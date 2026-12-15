// SPDX-License-Identifier: Apache-2.0
// Evaluation orchestration (section 6): grades, profile evaluation, verdict,
// optional score and the inventory — pure functions over the scan data.

import type {
  AgilityAssessment,
  Coverage,
  Finding,
  Grades,
  HybridCredit,
  InventoryEntry,
  LibraryEntry,
  Profile,
  Score,
  ScoringData,
  VerdictResult,
} from "../../types.js";
import type { StandardsData } from "../standards.js";
import { agilityGrade, exposureGrade, strengthGrade } from "./grades.js";
import { buildInventory } from "./profile.js";
import { deriveVerdict } from "./verdict.js";
import { computeScore } from "./score.js";

export interface EvaluateInput {
  findings: Finding[];
  coverage: Coverage;
  libraries: LibraryEntry[];
  agility: AgilityAssessment;
  hybridCredits: HybridCredit[];
  profile: Profile;
  standards: StandardsData;
  scoring: ScoringData;
  /** The user requested the optional estimated score. */
  requestScore: boolean;
}

export interface EvaluateOutput {
  grades: Grades;
  verdict: VerdictResult;
  score?: Score;
  inventory: InventoryEntry[];
}

/** Run the full evaluation: grades, verdict, optional score, inventory. */
export function evaluateScan(input: EvaluateInput): EvaluateOutput {
  const exposure = exposureGrade({
    findings: input.findings,
    scopeLimited: input.coverage.scopeLimited,
    filesScanned: input.coverage.filesScanned,
    filesTotal: input.coverage.filesTotal,
  });
  const strength = strengthGrade({
    findings: input.findings,
    profile: input.profile,
    uncoveredLanguages: input.coverage.uncoveredLanguages.map((u) => u.language),
    scopeLimited: input.coverage.scopeLimited,
  });
  const agility = agilityGrade({
    agility: input.agility,
    libraries: input.libraries,
    filesScanned: input.coverage.filesScanned,
    filesTotal: input.coverage.filesTotal,
  });

  const grades: Grades = {
    sec11Exposure: exposure,
    sec12Strength: { red: strength.red, yellow: strength.yellow, grade: strength.grade },
    sec13Agility: agility,
  };

  const verdict = deriveVerdict({
    profile: input.profile,
    findings: input.findings,
    exposure,
    agility,
    strengthGrade: strength.grade,
    coverage: input.coverage,
    libraries: input.libraries,
    hybridCredits: input.hybridCredits,
  });

  const score =
    input.requestScore && exposure !== null && agility !== null
      ? computeScore({
          profile: input.profile,
          exposure,
          agility,
          strengthGrade: strength.grade,
          scoring: input.scoring,
          verdictRanked: verdict.ranked,
        })
      : undefined;

  const inventory = buildInventory(input.findings, input.profile, input.standards);

  return { grades, verdict, ...(score ? { score } : {}), inventory };
}

export { agilityGrade, exposureGrade, strengthGrade } from "./grades.js";
export { buildInventory, standardUnderProfile } from "./profile.js";
export { deriveVerdict, deriveConfidence, deriveBasis } from "./verdict.js";
export { computeScore } from "./score.js";
export { evaluateVerdictGate, evaluateSeverityGate } from "./gates.js";