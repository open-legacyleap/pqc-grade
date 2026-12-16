// SPDX-License-Identifier: Apache-2.0
// Profile evaluation (task 6.4; pqc-readiness-verdict spec): per-algorithm
// inventory with status under the selected profile, and the standardness
// check that decides whether a PQC use counts as standard.

import {
  type Citation,
  type EditionPin,
  type Finding,
  type InventoryEntry,
  type Profile,
  type Use,
} from "../../types.js";
import { statusRowFor, type StandardsData } from "../standards.js";
import { isCategory5 } from "../normalize.js";

/**
 * Whether a PQC use is standard under the profile: FIPS-class, and under
 * CNSA 2.0 a visible Category 5 parameter set (ML-KEM-1024, ML-DSA-87, or
 * 256-bit LMS/XMSS). A use with no visible parameter set is not assumed
 * standard under CNSA 2.0.
 */
export function standardUnderProfile(profile: Profile, f: Finding): boolean {
  if (f.stdClass !== "fips") return false;
  if (profile === "cnsa2") return isCategory5(f.paramSet ?? null, f.token ?? "");
  return true;
}

/** Status lookup key: variant names roll up to their family (RSA-1024 → RSA). */
function statusKey(algorithm: string): string {
  if (/^RSA-\d+$/.test(algorithm)) return "RSA";
  if (/^ECDSA-/.test(algorithm)) return "ECDSA";
  if (/^AES/.test(algorithm)) return "AES";
  return algorithm;
}

function emptyCountsByUse(): Record<Use, number> {
  return { "key-exchange": 0, signature: 0, unclassified: 0 };
}

function emptyCountsByPathClass(): InventoryEntry["countsByPathClass"] {
  return { core: 0, "non-core": 0, test: 0, fixture: 0, vendored: 0, example: 0 };
}

/**
 * Build the inventory: one entry per algorithm, and for PQC one entry per
 * visible parameter set. Counts by use and path class; status and citation
 * from the cited standards data under the selected profile. An algorithm
 * without a status row says so explicitly.
 *
 * Hybrid-component findings (credited classical halves) are excluded: they
 * are credits listed under hybrid credits, not inventory uses.
 */
export function buildInventory(
  findings: Finding[],
  profile: Profile,
  standards: StandardsData,
): InventoryEntry[] {
  const entries = new Map<string, InventoryEntry>();
  for (const f of findings) {
    if (f.kind === "hybrid-component") continue;
    const isPqc =
      f.family === "pqc-kem" || f.family === "pqc-signature" || f.family === "hybrid";
    const key = isPqc ? `${f.algorithm}\u0000${f.paramSet ?? ""}` : f.algorithm;
    let entry = entries.get(key);
    if (!entry) {
      entry = {
        algorithm: f.algorithm,
        family: f.family,
        ...(f.paramSet ? { paramSet: f.paramSet } : {}),
        countsByUse: emptyCountsByUse(),
        countsByPathClass: emptyCountsByPathClass(),
        quantumVulnerable: f.family === "classical-asymmetric",
      };
      entries.set(key, entry);
    }
    entry.countsByUse[f.use] += 1;
    entry.countsByPathClass[f.pathClass.value] += 1;
  }

  for (const entry of entries.values()) {
    // Hybrid constructions read the shared "hybrid" status row; variant
    // names roll up to their family (RSA-1024 → RSA).
    const lookupKey = entry.family === "hybrid" ? "hybrid" : statusKey(entry.algorithm);
    const row = statusRowFor(standards, profile, lookupKey);
    if (row) {
      entry.status = { status: row.status, citation: row.citation };
      if (row.standardClass) entry.standardClass = row.standardClass;
    } else {
      entry.statusNote = "no status recorded for this algorithm under the profile";
    }
  }

  const total = (e: InventoryEntry): number =>
    Object.values(e.countsByUse).reduce((n, c) => n + c, 0);
  return [...entries.values()].sort(
    (a, b) =>
      total(b) - total(a) ||
      a.algorithm.localeCompare(b.algorithm) ||
      String(a.paramSet ?? "").localeCompare(String(b.paramSet ?? "")),
  );
}

/** A pinned edition as printed in a report's sources list. */
export interface SourceEditionCitation extends Citation {
  verification: EditionPin["verification"];
}

/**
 * The pinned editions a profile's report relies on. Both profiles draw on the
 * same pinned dataset — the status rows, strength rules and PQC parameter sets
 * all cite into it — so the full pin list is returned; the profile is carried
 * for call-site symmetry.
 */
export function profileSourceCitation(
  standards: { editions: EditionPin[] },
  profile: Profile,
): SourceEditionCitation[] {
  void profile;
  return standards.editions.map((pin) => ({
    document: pin.title,
    section: "Pinned edition",
    edition: pin.edition,
    retrieved: pin.retrieved,
    url: pin.url,
    verification: pin.verification,
  }));
}