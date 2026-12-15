// SPDX-License-Identifier: Apache-2.0
// Explicit snapshot refresh (task 5.5; crypto-standards-data spec).
//
// The ONLY command that may use the network. It announces network use before
// any request, re-checks each snapshot entry against its ecosystem registry,
// records last_checked/latest_seen, and bumps the snapshot version. Scans
// never call this module; they read the vendored snapshot offline.

import { readFileSync, writeFileSync } from "node:fs";
import { dataPath } from "../pkg-root.js";
import type { PqcSnapshotDoc } from "./snapshot.js";

/** Announced before any request is made. */
export const NETWORK_NOTICE =
  "pqcgrade snapshot refresh: this command uses the network to re-check each snapshot entry against its ecosystem registry. No scan does this.";

const REQUEST_TIMEOUT_MS = 15_000;

export interface RefreshEntryResult {
  package: string;
  ecosystem: string;
  latest?: string;
  error?: string;
  skipped?: string;
}

export interface RefreshResult {
  ok: boolean;
  notice: string;
  checked: number;
  failed: number;
  skipped: number;
  results: RefreshEntryResult[];
  version?: string;
  error?: string;
}

export interface RefreshOptions {
  /** Snapshot to read; defaults to the vendored data/pqc-snapshot.json. */
  snapshotPath?: string;
  /** Where to write the refreshed snapshot; defaults to snapshotPath. */
  outputPath?: string;
  /** Fetch implementation (tests inject a mock). Defaults to global fetch. */
  fetchImpl?: (url: string, init?: { signal?: AbortSignal }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;
  /** Line logger; defaults to console.log. */
  log?: (line: string) => void;
  /** Clock; defaults to the current time. */
  now?: () => Date;
}

function jsonPath(value: unknown, path: Array<string | number>): unknown {
  let current: unknown = value;
  for (const key of path) {
    if (current === null || typeof current !== "object") return undefined;
    current = (current as Record<string | number, unknown>)[key];
  }
  return current;
}

/** Latest version of a package in its ecosystem registry, or a thrown error. */
async function fetchLatest(
  ecosystem: string,
  pkg: string,
  fetchImpl: NonNullable<RefreshOptions["fetchImpl"]>,
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    if (ecosystem === "npm") {
      const res = await fetchImpl(`https://registry.npmjs.org/${pkg}`, { signal: controller.signal });
      if (!res.ok) throw new Error(`registry responded ${res.status}`);
      const latest = jsonPath(await res.json(), ["dist-tags", "latest"]);
      if (typeof latest !== "string") throw new Error("no dist-tags.latest in registry response");
      return latest;
    }
    if (ecosystem === "pypi") {
      const res = await fetchImpl(`https://pypi.org/pypi/${pkg}/json`, { signal: controller.signal });
      if (!res.ok) throw new Error(`registry responded ${res.status}`);
      const version = jsonPath(await res.json(), ["info", "version"]);
      if (typeof version !== "string") throw new Error("no info.version in registry response");
      return version;
    }
    if (ecosystem === "maven") {
      const [group, artifact] = pkg.split(":");
      if (!group || !artifact) throw new Error("maven package must be groupId:artifactId");
      const url = `https://search.maven.org/solrsearch/select?q=g%3A%22${encodeURIComponent(group)}%22+AND+a%3A%22${encodeURIComponent(artifact)}%22&rows=1&wt=json`;
      const res = await fetchImpl(url, { signal: controller.signal });
      if (!res.ok) throw new Error(`registry responded ${res.status}`);
      const latest = jsonPath(await res.json(), ["response", "docs", 0, "latestVersion"]);
      if (typeof latest !== "string") throw new Error("no latestVersion in search response");
      return latest;
    }
    if (ecosystem === "go") {
      const res = await fetchImpl(`https://proxy.golang.org/${pkg}/@latest`, { signal: controller.signal });
      if (!res.ok) throw new Error(`proxy responded ${res.status}`);
      const version = jsonPath(await res.json(), ["Version"]);
      if (typeof version !== "string") throw new Error("no Version in proxy response");
      return version.replace(/^v/, "");
    }
    throw new Error(`no registry lookup for ecosystem ${ecosystem}`);
  } finally {
    clearTimeout(timer);
  }
}

/** Bump the snapshot revision; reset when the month rolls over. */
export function bumpVersion(version: string, now: Date): string {
  const m = /^pqcgrade-pqc-(\d{4})\.(\d{1,2})-(\d+)$/.exec(version);
  const ym = `${now.getUTCFullYear()}.${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  if (!m) return `${version}-r${now.getTime()}`;
  const [, y, mo, rev] = m;
  if (y && mo && `${y}.${mo}` !== ym) return `pqcgrade-pqc-${ym}-1`;
  return `pqcgrade-pqc-${y}.${mo}-${Number(rev) + 1}`;
}

/**
 * Refresh the vendored snapshot. Announces network use before any request.
 * Never throws for per-entry failures; the result records them.
 */
export async function refreshSnapshot(options: RefreshOptions = {}): Promise<RefreshResult> {
  const log = options.log ?? ((line: string) => console.log(line));
  const now = options.now ?? (() => new Date());
  const fetchImpl = options.fetchImpl ?? (globalThis.fetch as NonNullable<RefreshOptions["fetchImpl"]>);
  const snapshotPath = options.snapshotPath ?? dataPath("pqc-snapshot.json");
  const outputPath = options.outputPath ?? snapshotPath;

  // 1. Announce network use BEFORE any request.
  log(NETWORK_NOTICE);

  // 2. Load the snapshot.
  let doc: PqcSnapshotDoc;
  try {
    doc = JSON.parse(readFileSync(snapshotPath, "utf8")) as PqcSnapshotDoc;
  } catch (err) {
    return { ok: false, notice: NETWORK_NOTICE, checked: 0, failed: 0, skipped: 0, results: [], error: `cannot read snapshot: ${String(err)}` };
  }

  // 3. Re-check each entry (runtimes are not registry packages).
  const results: RefreshEntryResult[] = [];
  const today = now().toISOString().slice(0, 10);
  for (const entry of doc.entries) {
    if (entry.kind === "runtime") {
      results.push({ package: entry.package, ecosystem: entry.ecosystem, skipped: "runtime entry; not a registry package" });
      continue;
    }
    try {
      const latest = await fetchLatest(entry.ecosystem, entry.package, fetchImpl);
      entry.latest_seen = latest;
      entry.last_checked = today;
      results.push({ package: entry.package, ecosystem: entry.ecosystem, latest });
      log(`  checked ${entry.ecosystem}/${entry.package}: latest ${latest}`);
    } catch (err) {
      entry.last_checked = today;
      results.push({ package: entry.package, ecosystem: entry.ecosystem, error: String(err) });
      log(`  FAILED ${entry.ecosystem}/${entry.package}: ${String(err)}`);
    }
  }

  const checked = results.filter((r) => r.latest !== undefined).length;
  const failed = results.filter((r) => r.error !== undefined).length;
  const skipped = results.filter((r) => r.skipped !== undefined).length;

  if (checked === 0) {
    return {
      ok: false,
      notice: NETWORK_NOTICE,
      checked,
      failed,
      skipped,
      results,
      error: "no entry could be re-checked; the snapshot was left unchanged",
    };
  }

  // 4. Write the refreshed snapshot.
  doc.generated_at = now().toISOString();
  doc.data_date = today;
  doc.version = bumpVersion(doc.version, now());
  try {
    writeFileSync(outputPath, `${JSON.stringify(doc, null, 2)}\n`);
  } catch (err) {
    return { ok: false, notice: NETWORK_NOTICE, checked, failed, skipped, results, error: `cannot write snapshot: ${String(err)}` };
  }

  log(`pqcgrade snapshot refresh: ${checked} checked, ${failed} failed, ${skipped} skipped; snapshot ${doc.version}`);
  return { ok: failed === 0, notice: NETWORK_NOTICE, checked, failed, skipped, results, version: doc.version };
}