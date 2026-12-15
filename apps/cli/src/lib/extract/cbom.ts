// SPDX-License-Identifier: Apache-2.0
// CBOM presence detection (task 5.4; cbom-export spec).
//
// A CycloneDX document with cryptographic-asset components counts as a CBOM
// present for agility — unless PQC Grade produced it: a CBOM whose tool
// metadata names `pqcgrade` is excluded, so a re-scan of our own output never
// gains CBOM credit.

import { engineRegex, loadRules } from "../rules.js";

export interface CbomFileRecord {
  file: string;
  /** True when the file was produced by PQC Grade itself and is excluded. */
  excluded: boolean;
}

export interface CbomDetectionOutput {
  /** True when at least one non-self CBOM is present. */
  cbomPresent: boolean;
  /** Every detected CBOM file, including excluded self-produced ones. */
  cbomFiles: CbomFileRecord[];
}

/**
 * Whether a committed CBOM was produced by PQC Grade itself: its tool
 * metadata names the producer. A third-party CBOM, or unparseable JSON that
 * does not name it, is not excluded.
 */
export function isPqcgradeCbom(text: string): boolean {
  try {
    const tools = (JSON.parse(text) as { metadata?: { tools?: unknown } }).metadata?.tools as
      | Array<{ name?: string }>
      | { components?: Array<{ name?: string }>; services?: Array<{ name?: string }> }
      | undefined;
    const list = Array.isArray(tools)
      ? tools
      : [...(tools?.components ?? []), ...(tools?.services ?? [])];
    return list.some((t) => t?.name === "pqcgrade");
  } catch {
    return /"name"\s*:\s*"pqcgrade"/.test(text.slice(0, 16384));
  }
}

/** Detect CBOM files among scanned file contents, with self-exclusion. */
export function detectCbomPresence(fileContents: Map<string, string>): CbomDetectionOutput {
  const data = loadRules();
  const cbomFile = engineRegex(data, "cbomFile");
  const cbomContent = engineRegex(data, "cbomContent");
  const cbomFiles: CbomFileRecord[] = [];
  for (const [path, content] of fileContents) {
    if (!cbomFile.test(path)) continue;
    if (!cbomContent.test(content)) continue;
    cbomFiles.push({ file: path, excluded: isPqcgradeCbom(content) });
  }
  cbomFiles.sort((a, b) => a.file.localeCompare(b.file));
  return {
    cbomPresent: cbomFiles.some((f) => !f.excluded),
    cbomFiles,
  };
}