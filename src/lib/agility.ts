// SPDX-License-Identifier: Apache-2.0
// Agility assessment aggregation (SEC-13; task 5.4).
//
// Collects the SEC-13 inputs from the per-file extraction results, the
// library scan and the CBOM detection into the AgilityAssessment part of the
// result model.

import type { AgilityAssessment, LibraryEntry, PathClass } from "../types.js";
import type { CbomDetectionOutput } from "./extract/cbom.js";

export interface PerFileAgilityInput {
  path: string;
  pathClass: PathClass;
  callSite: boolean;
  configSelected: boolean;
  configSelectedLine: number | null;
}

export interface AgilityInput {
  perFile: PerFileAgilityInput[];
  libraries: LibraryEntry[];
  cbom: CbomDetectionOutput;
}

/** Aggregate SEC-13 agility inputs. */
export function buildAgilityAssessment(input: AgilityInput): AgilityAssessment {
  const callSiteFiles = input.perFile.filter((f) => f.callSite);
  const coreCallSiteFiles = callSiteFiles.filter((f) => f.pathClass === "core");
  const configEvidence = input.perFile
    .filter((f) => f.configSelected && f.configSelectedLine !== null)
    .map((f) => ({ file: f.path, line: f.configSelectedLine as number }))
    .sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
  return {
    callSiteFiles: callSiteFiles.length,
    coreCallSiteFiles: coreCallSiteFiles.length,
    configSelectedAlgorithms: input.perFile.some((f) => f.configSelected),
    configEvidence,
    libraryPaths: input.libraries
      .filter((l) => l.crypto)
      .map((l) => ({ name: l.name, pqcPath: l.pqcPath }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    cbomPresent: input.cbom.cbomPresent,
    cbomFiles: input.cbom.cbomFiles,
  };
}