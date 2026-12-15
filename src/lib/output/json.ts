// SPDX-License-Identifier: Apache-2.0
// JSON report writer (task 7.1; readiness-reports spec).
//
// The JSON report is the machine-readable form of the scan result. It is
// byte-identical for identical input and options: the pipeline sorts findings,
// the scan time is injectable, and keys are emitted in the result model's
// fixed order.

import { writeFileSync } from "node:fs";
import type { ScanResult } from "../../types.js";

/** Render the result as the JSON report document. */
export function renderJsonReport(result: ScanResult): string {
  return JSON.stringify(result, null, 2);
}

/** Write the JSON report to a path. */
export function writeJsonReport(result: ScanResult, path: string): void {
  writeFileSync(path, `${renderJsonReport(result)}\n`, "utf8");
}