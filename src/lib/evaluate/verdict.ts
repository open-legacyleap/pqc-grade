// SPDX-License-Identifier: Apache-2.0
// Verdict derivation (task 6.5; pqc-readiness-verdict spec).
//
// Precedence: insufficient-data over all others; the ranked verdicts order
// quantum-safe > in-transition > migration-owed > not-started; no-crypto-in-
// source and insufficient-data are unranked. quantum-safe is withheld unless
// exposure is 3, every PQC use is standard under the profile, there is no
// strength gap, and coverage has no gaps. Confidence never exceeds medium.

import {
  RANKED_VERDICTS,
  type Coverage,
  type Finding,
  type HybridCredit,
  type LibraryEntry,
  type Profile,
  type VerdictResult,
  type VerdictValue,
} from "../../types.js";
import { countedQuantum, pqcFindings } from "./grades.js";
import { standardUnderProfile } from "./profile.js";

export interface VerdictInput {
  profile: Profile;
  findings: Finding[];
  exposure: number | null;
  agility: number | null;
  strengthGrade: number | null;
  coverage: Coverage;
  libraries: LibraryEntry[];
  hybridCredits: HybridCredit[];
}

/** Confidence ceiling: low unless every detected library resolved and no scope limit. */
export function deriveConfidence(
  libraries: LibraryEntry[],
  scopeLimited: boolean,
): "low" | "medium" {
  const unresolved = libraries.some((l) => l.crypto && l.pqcPath === "unknown");
  return unresolved || scopeLimited ? "low" : "medium";
}

/**
 * Verdict basis: estimated unless derived solely from measured facts. Info
 * and inventory findings do not drive the verdict, so they do not force
 * "estimated"; a scan whose verdict-relevant findings are all parsed (key
 * material) can be measured.
 */
export function deriveBasis(findings: Finding[]): "measured" | "estimated" {
  const relevant = findings.filter((f) => f.severity !== "info");
  if (relevant.length === 0) return "estimated";
  return relevant.every((f) => f.basis === "measured") ? "measured" : "estimated";
}

function ranked(verdict: VerdictValue, reason: string | undefined): VerdictResult {
  return { verdict, ranked: true, ...(reason ? { reason } : {}), confidence: "medium", basis: "estimated" };
}

/** Derive the verdict from the grades, findings, coverage and libraries. */
export function deriveVerdict(input: VerdictInput): VerdictResult {
  const { profile, findings, coverage, libraries } = input;
  const confidence = deriveConfidence(libraries, coverage.scopeLimited);
  const basis = deriveBasis(findings);
  const withMeta = (v: VerdictValue, rankedFlag: boolean, reason?: string): VerdictResult => ({
    verdict: v,
    ranked: rankedFlag,
    ...(reason ? { reason } : {}),
    confidence,
    basis,
  });

  // 1. insufficient-data takes precedence over every other verdict.
  const detected = coverage.detectedLanguages;
  const uncoveredSet = new Set(coverage.uncoveredLanguages.map((u) => u.language));
  const coverageGap = detected.length > 0 && detected.every((d) => uncoveredSet.has(d.language));
  if (input.exposure === null || input.agility === null || coverageGap) {
    return withMeta("insufficient-data", false);
  }

  const exposure = input.exposure;
  const agility = input.agility;
  const strength = input.strengthGrade;
  const adoption = pqcFindings(findings).length > 0;
  const noClassical = countedQuantum(findings).length === 0;
  const allStandard = pqcFindings(findings).every((f) => standardUnderProfile(profile, f));
  const anyUncovered = coverage.uncoveredLanguages.length > 0;

  // 2. Nothing PQC-relevant found.
  if (!adoption && noClassical) {
    // A CNSA 2.0 strength gap still makes the tree migration-owed.
    if (profile === "cnsa2" && strength !== null && strength < 3) {
      return withMeta("migration-owed", true, "strength-gap");
    }
    return withMeta("no-crypto-in-source", false);
  }

  // 3. PQC adoption present: quantum-safe is a high bar (design D6).
  if (adoption) {
    const reasons: string[] = [];
    if (coverage.scopeLimited || anyUncovered) reasons.push("coverage-gap");
    if (!allStandard) reasons.push("non-standard-pqc");
    if (profile === "cnsa2" && strength !== null && strength < 3) reasons.push("strength-gap");
    if (exposure !== 3) {
      reasons.push(noClassical ? "incomplete-walk" : "classical-remains");
    }
    if (reasons.length === 0) {
      return withMeta("quantum-safe", true);
    }
    return withMeta("in-transition", true, reasons.join("; "));
  }

  // 4. No adoption, classical use counted.
  return withMeta(exposure === 0 && agility <= 1 ? "not-started" : "migration-owed", true);
}

/** True when a verdict is one of the four ranked values. */
export function isRankedVerdict(v: VerdictValue): boolean {
  return (RANKED_VERDICTS as readonly string[]).includes(v);
}