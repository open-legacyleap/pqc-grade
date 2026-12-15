// SPDX-License-Identifier: Apache-2.0
// Verdict and severity gates (task 6.7; cli-interface spec).
//
// The minimum-verdict gate fails the run when the ranked verdict is below
// the minimum. An unranked verdict passes with a warning, and fails only
// under the strict option. The fail-on-severity gate fails when unsuppressed
// Red findings exist in non-discounted path classes (and Yellow findings too
// when --fail-on yellow is set). Suppressed findings are not in the findings
// list, so they are unsuppressed by construction.

import {
  DISCOUNTED_PATH_CLASSES,
  RANKED_VERDICTS,
  type Finding,
  type PathClass,
  type VerdictValue,
} from "../../types.js";

const discounted = new Set<PathClass>(DISCOUNTED_PATH_CLASSES);

export interface VerdictGateOutcome {
  tripped: boolean;
  warning?: string;
  message?: string;
}

/** The minimum-verdict gate. */
export function evaluateVerdictGate(
  verdict: VerdictValue,
  ranked: boolean,
  opts: { minVerdict?: VerdictValue; strict?: boolean },
): VerdictGateOutcome {
  if (!opts.minVerdict) return { tripped: false };
  const min = opts.minVerdict;
  if (ranked && (RANKED_VERDICTS as readonly string[]).includes(verdict)) {
    const tripped = RANKED_VERDICTS.indexOf(verdict) > RANKED_VERDICTS.indexOf(min);
    return {
      tripped,
      ...(tripped
        ? { message: `verdict '${verdict}' ranks below the minimum '${min}'` }
        : {}),
    };
  }
  if (opts.strict) {
    return {
      tripped: true,
      message: `verdict '${verdict}' is unranked and the strict option is set`,
    };
  }
  return {
    tripped: false,
    warning: `verdict '${verdict}' is unranked, so the minimum '${min}' cannot be compared; the gate passes (strict mode fails on unranked verdicts)`,
  };
}

export interface SeverityGateOutcome {
  tripped: boolean;
  count: number;
  message?: string;
}

/**
 * The fail-on-severity gate. `red` fails on Red findings; `yellow` fails on
 * Yellow or Red findings (severity threshold semantics). Only non-discounted
 * path classes count.
 */
export function evaluateSeverityGate(
  findings: Finding[],
  opts: { failOn?: "red" | "yellow" },
): SeverityGateOutcome {
  if (!opts.failOn) return { tripped: false, count: 0 };
  const matching = findings.filter((f) => {
    if (f.severity === undefined) return false;
    if (discounted.has(f.pathClass.value)) return false;
    return opts.failOn === "yellow"
      ? f.severity === "red" || f.severity === "yellow"
      : f.severity === "red";
  });
  return {
    tripped: matching.length > 0,
    count: matching.length,
    ...(matching.length > 0
      ? { message: `${matching.length} unsuppressed ${opts.failOn === "yellow" ? "Red/Yellow" : "Red"} finding(s) in non-discounted path classes` }
      : {}),
  };
}