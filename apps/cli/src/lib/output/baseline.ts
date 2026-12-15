// SPDX-License-Identifier: Apache-2.0
// Baseline comparison (task 7.3; readiness-reports spec).
//
// Compares a scan against a previous JSON result and reports added, removed
// and changed findings and any verdict change. Findings are identified by
// their stable id (rule, file, line, algorithm); a finding that moved counts
// as one removed and one added, which is the honest reading.

import type { Finding, ScanResult, VerdictValue } from "../../types.js";

export interface BaselineComparison {
  comparedWith: string;
  added: string[];
  removed: string[];
  changed: string[];
  verdictChange?: { from: VerdictValue; to: VerdictValue };
}

function comparableFields(f: Finding): Record<string, unknown> {
  return {
    algorithm: f.algorithm,
    family: f.family,
    kind: f.kind,
    use: f.use,
    severity: f.severity ?? null,
    weakness: f.weakness ?? null,
    pathClass: f.pathClass.value,
    basis: f.basis,
    paramSet: f.paramSet ?? null,
    keySizeBits: f.keySizeBits ?? null,
  };
}

/** Compare the current result against a baseline result. */
export function compareBaseline(current: ScanResult, baseline: ScanResult): BaselineComparison {
  const currentById = new Map(current.findings.map((f) => [f.id, f]));
  const baselineById = new Map(baseline.findings.map((f) => [f.id, f]));

  const added: string[] = [];
  const changed: string[] = [];
  for (const [id, f] of currentById) {
    const prev = baselineById.get(id);
    if (!prev) {
      added.push(id);
      continue;
    }
    const a = comparableFields(prev);
    const b = comparableFields(f);
    const differs = Object.keys(a).some((key) => a[key] !== b[key]);
    if (differs) changed.push(id);
  }

  const removed: string[] = [];
  for (const id of baselineById.keys()) {
    if (!currentById.has(id)) removed.push(id);
  }

  added.sort();
  removed.sort();
  changed.sort();

  const comparison: BaselineComparison = {
    comparedWith: baseline.scanTime,
    added,
    removed,
    changed,
  };
  if (baseline.verdict.verdict !== current.verdict.verdict) {
    comparison.verdictChange = { from: baseline.verdict.verdict, to: current.verdict.verdict };
  }
  return comparison;
}