// SPDX-License-Identifier: Apache-2.0
// Vendored PQC snapshot loader and resolver (task 5.2/5.3; design D8).
//
// The snapshot ships as versioned JSON (data/pqc-snapshot.json), re-derived
// from primary release notes. Every lookup is a pure function over the
// vendored data — no socket, no binary. When a datum is absent the caller
// gets `unknown`, never a permissive default.
//
// Resolution semantics are ported from the upstream reference (see
// THIRD_PARTY.md): no entry → unknown; entry without a minimum version →
// none; entry with a minimum but no resolved version → unknown; version at
// or above the minimum → ready; below → upgrade-required.

import { readFileSync } from "node:fs";
import { dataPath } from "../pkg-root.js";
import type { PqcPath } from "../../types.js";

export interface PqcSnapshotEntry {
  ecosystem: "npm" | "pypi" | "maven" | "go";
  package: string;
  kind: "library" | "runtime";
  /** First release exposing the PQC algorithms, or null for classical-only. */
  pqc_min_version: string | null;
  algorithms: string[];
  source_url: string;
  /** Date the entry was verified against its primary source, when recorded. */
  verified?: string;
  note?: string;
  /** Latest version observed at the last refresh, when recorded. */
  latest_seen?: string;
  /** Date the entry was last re-checked, when recorded. */
  last_checked?: string;
}

export interface PqcSnapshotDoc {
  version: string;
  generated_at: string;
  source: string;
  data_date: string;
  entries: PqcSnapshotEntry[];
}

export interface PqcResolution {
  ecosystem: string;
  package: string;
  version: string | null;
  pqc_path: PqcPath;
  pqc_min_version: string | null;
  source_url?: string;
}

let cached: PqcSnapshotDoc | null = null;

/** Load the vendored snapshot. */
export function loadSnapshot(): PqcSnapshotDoc {
  if (cached) return cached;
  cached = JSON.parse(readFileSync(dataPath("pqc-snapshot.json"), "utf8")) as PqcSnapshotDoc;
  return cached;
}

/** Snapshot version and data date, for reports. */
export function snapshotMeta(): { version: string; date: string } {
  const doc = loadSnapshot();
  return { version: doc.version, date: doc.data_date };
}

/**
 * Tolerant numeric version compare: splits on any non-digit run. Unparseable
 * segments compare as 0 (never throws).
 */
export function cmpVersion(a: string, b: string): number {
  const pa = String(a)
    .split(/[^0-9]+/)
    .filter((x) => x !== "")
    .map((x) => Number(x));
  const pb = String(b)
    .split(/[^0-9]+/)
    .filter((x) => x !== "")
    .map((x) => Number(x));
  const n = Math.max(pa.length, pb.length);
  for (let i = 0; i < n; i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

/** PyPI names compare under PEP 503 normalisation (`PyJWT` = `pyjwt`). */
function normalizedName(ecosystem: string, name: string): string {
  const trimmed = name.trim().toLowerCase();
  return ecosystem === "pypi" ? trimmed.replace(/[-_.]+/g, "-") : trimmed;
}

/** The snapshot entry for a library, or null (caller → pqc_path unknown). */
export function lookupPqc(ecosystem: string, pkg: string): PqcSnapshotEntry | null {
  const doc = loadSnapshot();
  const key = normalizedName(ecosystem, pkg);
  return (
    doc.entries.find(
      (e) => e.ecosystem === ecosystem && normalizedName(ecosystem, e.package) === key,
    ) ?? null
  );
}

/** Resolve a (library, version) against the PQC snapshot. Pure, offline. */
export function resolvePqc(ecosystem: string, pkg: string, version: string | null): PqcResolution {
  const entry = lookupPqc(ecosystem, pkg);
  const base = { ecosystem, package: pkg, version };
  if (!entry) return { ...base, pqc_path: "unknown", pqc_min_version: null };
  if (entry.pqc_min_version === null) {
    return { ...base, pqc_path: "none", pqc_min_version: null, source_url: entry.source_url };
  }
  if (!version) {
    return { ...base, pqc_path: "unknown", pqc_min_version: entry.pqc_min_version, source_url: entry.source_url };
  }
  const ready = cmpVersion(version, entry.pqc_min_version) >= 0;
  return {
    ...base,
    pqc_path: ready ? "ready" : "upgrade-required",
    pqc_min_version: entry.pqc_min_version,
    source_url: entry.source_url,
  };
}

// ---------------------------------------------------------------------------
// Staleness (crypto-standards-data spec: warn after 180 days)
// ---------------------------------------------------------------------------

/** A snapshot older than this many days at scan time is stale. */
export const SNAPSHOT_STALE_DAYS = 180;

const DAY_MS = 86_400_000;

/**
 * Whether the snapshot is stale at the given scan instant. Scans still work
 * offline; the report warns.
 */
export function snapshotStale(scanMs: number, dataDate?: string): boolean {
  const date = dataDate ?? loadSnapshot().data_date;
  const t = Date.parse(`${date}T00:00:00Z`);
  if (!Number.isFinite(t)) return false;
  return scanMs - t > SNAPSHOT_STALE_DAYS * DAY_MS;
}