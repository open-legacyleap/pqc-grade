// SPDX-License-Identifier: Apache-2.0
// Optional estimated score (task 6.6; design D4; pqc-readiness-verdict spec).
//
// The score is the weighted mean of the profile's grades scaled to 100,
// rounded half up. Weights are equal — a stated convention, not a standard.
// When exposure is 0 the score is capped below the high-readiness threshold
// defined in the standards data, and the output records `capped`, the
// uncapped value and the reason. Unranked verdicts produce no score.

import type { Profile, Score } from "../../types.js";
import type { ScoringData } from "../../types.js";

function roundHalfUp(x: number): number {
  return Math.floor(x + 0.5 + 1e-9);
}

export interface ScoreInput {
  profile: Profile;
  exposure: number;
  agility: number;
  /** Strength grade; null under nist or when unavailable. */
  strengthGrade: number | null;
  scoring: ScoringData;
  /** Unranked verdicts produce no score. */
  verdictRanked: boolean;
}

export function computeScore(input: ScoreInput): Score | null {
  if (!input.verdictRanked) return null;

  const grades: Record<string, number> =
    input.profile === "nist"
      ? { exposure: input.exposure, agility: input.agility }
      : {
          exposure: input.exposure,
          // An unavailable strength grade averages as 3 (no gap found), as in
          // the upstream reference; documented in docs/grading.md.
          strength: input.strengthGrade ?? 3,
          agility: input.agility,
        };

  const weights = input.scoring.weights;
  const gradeEntries = Object.entries(grades);
  const totalWeight = gradeEntries.reduce((n, [k]) => n + (weights[k] ?? 0), 0);
  const weighted = gradeEntries.reduce((n, [k, g]) => n + (weights[k] ?? 0) * g, 0);
  const uncapped = roundHalfUp((100 * weighted) / (3 * totalWeight));

  const cap = input.scoring.scoreCapWhenExposureZero;
  const capped = input.exposure === 0 && uncapped > cap.constant;
  const value = capped ? cap.constant : uncapped;

  return {
    value,
    capped,
    uncapped,
    ...(capped
      ? { cap: { constant: cap.constant, reason: cap.rationale } }
      : {}),
    weights: { ...weights },
    basis: "estimated",
  };
}