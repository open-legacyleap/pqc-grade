// SPDX-License-Identifier: Apache-2.0
// SEC-11 / SEC-12 / SEC-13 grades (tasks 6.1-6.3; pqc-readiness-verdict spec).
//
// The grade semantics follow the spec, with the upstream reference's exposure
// predicate and strength formula as the behavioral baseline. Documented
// deviations are noted at each function and in docs/grading.md.

import { DISCOUNTED_PATH_CLASSES, type Finding, type PathClass } from "../../types.js";
import { isCategory5 } from "../normalize.js";
import type { AgilityAssessment, LibraryEntry } from "../../types.js";

const discounted = new Set<PathClass>(DISCOUNTED_PATH_CLASSES);

/** Findings that count toward SEC-11 exposure (non-discounted classical asymmetric). */
export function countedQuantum(findings: Finding[]): Finding[] {
  return findings.filter(
    (f) => f.family === "classical-asymmetric" && !discounted.has(f.pathClass.value),
  );
}

/** PQC adoption findings (pqc-use, hybrid-component, or a pqc family). */
export function pqcFindings(findings: Finding[]): Finding[] {
  return findings.filter(
    (f) =>
      f.kind === "pqc-use" ||
      f.kind === "hybrid-component" ||
      f.family === "pqc-kem" ||
      f.family === "pqc-signature" ||
      f.family === "hybrid",
  );
}

export interface ExposureGradeInput {
  findings: Finding[];
  /** True when a counted (core/non-core) file went unread. */
  scopeLimited: boolean;
  /** Files actually scanned. */
  filesScanned: number;
  /** Candidates considered. */
  filesTotal: number;
}

/**
 * SEC-11 exposure grade 0-3 (spec):
 * - 3: none counted and the walk complete.
 * - 2: none on core paths, or none counted with an incomplete walk.
 * - 1: core-path use with PQC or hybrid adoption.
 * - 0: core-path use with no PQC adoption.
 * Unavailable (null) when nothing was scanned although candidates existed.
 */
export function exposureGrade(input: ExposureGradeInput): number | null {
  if (input.filesScanned === 0 && input.filesTotal > 0) return null;
  const counted = countedQuantum(input.findings);
  const core = counted.filter((f) => f.pathClass.value === "core");
  const adoption = pqcFindings(input.findings).length > 0;
  if (counted.length === 0) return input.scopeLimited ? 2 : 3;
  if (core.length === 0) return 2;
  return adoption ? 1 : 0;
}

export interface StrengthGradeInput {
  findings: Finding[];
  profile: "nist" | "cnsa2";
  /** Uncovered detected languages (SEC-12 rules do not cover them). */
  uncoveredLanguages: string[];
  scopeLimited: boolean;
}

/**
 * SEC-12 strength summary. Red findings are reported under every profile;
 * Yellow findings (and the strength grade) exist only under CNSA 2.0.
 *
 * Documented deviation from the upstream reference: the upstream strength
 * tally excludes P-256 ("graded as exposure"); the spec lists P-256 as a
 * CNSA 2.0 Yellow strength finding, so here every Yellow finding counts.
 *
 * Grade (cnsa2): 1 = Yellow or below-Category-5 PQC on core paths;
 * 2 = such findings outside core only; 3 = none. Null under nist (reported,
 * not graded) and when no weak findings exist but detected languages are
 * uncovered or a counted file went unread (the grade cannot be claimed).
 */
export function strengthGrade(input: StrengthGradeInput): {
  red: number;
  yellow: number;
  grade: number | null;
} {
  const weak = input.findings.filter((f) => f.severity === "red" || f.severity === "yellow");
  const counted = weak.filter((f) => !discounted.has(f.pathClass.value));
  const red = counted.filter((f) => f.severity === "red");
  const yellowAll = counted.filter((f) => f.severity === "yellow");

  if (input.profile !== "cnsa2") {
    // Red findings are still reported; the strength grade does not join the
    // verdict under NIST.
    return { red: red.length, yellow: 0, grade: null };
  }

  // Below-Category-5 PQC: FIPS-class PQC whose visible parameter set is not
  // Category 5 (or not visible).
  const belowCat5 = input.findings.filter((f) => {
    if (f.stdClass !== "fips") return false;
    if (f.kind !== "pqc-use") return false;
    return !isCategory5(f.paramSet ?? null, f.token ?? "");
  });
  const belowCat5Counted = belowCat5.filter((f) => !discounted.has(f.pathClass.value));
  const belowCat5Core = belowCat5Counted.filter((f) => f.pathClass.value === "core");

  const yellowCounted = yellowAll.length + belowCat5Counted.length;
  if (yellowCounted === 0 && belowCat5.length === 0) {
    if (input.uncoveredLanguages.length > 0 || input.scopeLimited) {
      return { red: red.length, yellow: 0, grade: null };
    }
    return { red: red.length, yellow: 0, grade: 3 };
  }
  const coreHits =
    yellowAll.filter((f) => f.pathClass.value === "core").length + belowCat5Core.length;
  const anyHits =
    yellowCounted +
    weak.filter((f) => discounted.has(f.pathClass.value) && f.severity === "yellow").length;
  const grade = coreHits > 0 ? 1 : anyHits > 0 ? 2 : 3;
  return { red: red.length, yellow: yellowAll.length, grade };
}

/** Centralized threshold: at most this many call-site files (spec scenario). */
export const CENTRALIZED_MAX_CALL_SITES = 3;
/** Scattered threshold: more than this many call-site files (spec scenario). */
export const SCATTERED_MIN_CALL_SITES = 5;

export interface AgilityGradeInput {
  agility: AgilityAssessment;
  libraries: LibraryEntry[];
  filesScanned: number;
  filesTotal: number;
}

/**
 * SEC-13 agility grade 0-3 (spec):
 * - 3: at most three call-site files, algorithms configuration-selected, and
 *   every detected library PQC-ready.
 * - 0: more than five call-site files, at least one core, and a detected
 *   library with PQC path none or unknown.
 * - A tree with no call sites and no crypto libraries scores at most 2.
 * Middle cases score 1 or 2 by how many readiness signals are present.
 * Unknown libraries are never ready.
 */
export function agilityGrade(input: AgilityGradeInput): number | null {
  if (input.filesScanned === 0 && input.filesTotal > 0) return null;
  const { agility, libraries } = input;
  const libraryEntries = libraries.filter((l) => l.crypto);
  const notDemonstrable =
    agility.callSiteFiles === 0 && !libraryEntries.some((l) => l.kind === "library");

  const allReady =
    libraryEntries.length > 0 && libraryEntries.every((l) => l.pqcPath === "ready");
  const anyNotReady = libraryEntries.some(
    (l) => l.pqcPath === "none" || l.pqcPath === "unknown",
  );

  const signals =
    (agility.callSiteFiles <= CENTRALIZED_MAX_CALL_SITES ? 1 : 0) +
    (agility.configSelectedAlgorithms ? 1 : 0) +
    (allReady ? 1 : 0);

  if (notDemonstrable) return Math.min(signals, 2);
  if (signals === 3) return 3;
  if (
    agility.callSiteFiles > SCATTERED_MIN_CALL_SITES &&
    agility.coreCallSiteFiles >= 1 &&
    anyNotReady
  ) {
    return 0;
  }
  return Math.max(1, Math.min(signals, 2));
}