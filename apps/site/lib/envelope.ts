// SPDX-License-Identifier: Apache-2.0
// The sealed-envelope contract (change pqcgrade-web-site, design D5).
//
// The site renders committed envelopes verbatim: it never re-derives a
// verdict, grade, count, or percentage. This module is the delivery-safe
// structural contract — no filesystem access, because the served graph
// never touches fs (the site-boundary check enforces that). Full schema
// validation happens at build time in scripts/build-samples-manifest.mjs,
// which runs ajv against apps/cli/schemas/result.schema.json; the
// structural guard here re-checks the shape of the generated data so a
// hand-edited or corrupt generated module fails loudly at build/render
// time instead of rendering undefined.

import type { Severity, Verdict } from "./status";

export interface SealedTool {
  name: string;
  version: string;
}

export interface SealedVerdict {
  verdict: Verdict;
  ranked: boolean;
  reason?: string;
  confidence: "low" | "medium";
  basis: string;
}

export interface SealedGrades {
  sec11Exposure: number | null;
  sec12Strength: { red: number; yellow: number; grade: number | null };
  sec13Agility: number | null;
}

export interface SealedLanguageCount {
  language: string;
  fileCount: number;
}

export interface SealedCoverage {
  filesTotal: number;
  filesScanned: number;
  skipped: { reason: string; count: number }[];
  scopeLimited: boolean;
  unreadCandidates: number;
  detectedLanguages: SealedLanguageCount[];
  uncoveredLanguages: SealedLanguageCount[];
  notExamined: string[];
}

export interface SealedCitation {
  document: string;
  section: string;
  edition: string;
  retrieved: string;
  url?: string;
}

export interface SealedFinding {
  id: string;
  rule: string;
  kind?: string;
  algorithm: string;
  use?: string;
  family?: string;
  file: string;
  line: number;
  pathClass: { value: string; basis: string };
  basis: "measured" | "estimated";
  severity?: Severity;
  weakness?: string;
  citation?: SealedCitation;
  [key: string]: unknown;
}

export interface SealedInventoryEntry {
  algorithm: string;
  family: string;
  paramSet?: string;
  countsByUse: Record<string, number>;
  countsByPathClass: Record<string, number>;
  quantumVulnerable: boolean;
  standardClass?: string;
  status?: { status: string; citation: SealedCitation };
  [key: string]: unknown;
}

export interface SealedSuppressedMatch {
  rule: string;
  file: string;
  line: number;
  reason: string;
  source: string;
}

export interface SealedSuppressed {
  total: number;
  matches: SealedSuppressedMatch[];
}

export interface SealedHybridCredit {
  id: string;
  file: string;
  line: number;
  hybrid: string;
  classicalComponent: string;
  surface: string;
  inNonTransportConfig: boolean;
  basis: string;
  reason: string;
  [key: string]: unknown;
}

export interface SealedLibrary {
  ecosystem: string;
  name: string;
  version?: string;
  crypto: boolean;
  kind: string;
  pqcPath: string;
  snapshotMinVersion?: string;
  snapshotSourceUrl?: string;
  [key: string]: unknown;
}

export interface SealedEdition {
  id: string;
  title: string;
  edition: string;
  verification: "verified" | "unverified";
  retrieved: string;
  url?: string;
  note?: string;
}

export interface SealedStandards {
  version: string;
  editions: SealedEdition[];
  snapshot: { version: string; date: string; stale: boolean };
}

export interface SealedScore {
  value: number;
  capped: boolean;
  uncapped: number;
  cap?: { constant: number; reason: string };
  weights: Record<string, number>;
  basis: string;
}

export interface SealedAgility {
  callSiteFiles: number;
  coreCallSiteFiles: number;
  configSelectedAlgorithms?: boolean;
  configEvidence?: { file: string; line: number }[];
  libraryPaths?: { name: string; pqcPath: string }[];
  cbomPresent: boolean;
  cbomFiles?: { file: string; excluded: boolean }[];
  [key: string]: unknown;
}

/**
 * A committed sealed scan envelope: the complete report.json the CLI
 * writes, as committed under apps/site/samples/. Top-level keys mirror
 * schemas/result.schema.json; deep structures carry an index signature
 * where the site renders only a subset.
 */
export interface SealedSample {
  tool: SealedTool;
  scanTime: string;
  target: string;
  profile: "nist" | "cnsa2";
  standards: SealedStandards;
  coverage: SealedCoverage;
  findings: SealedFinding[];
  suppressed: SealedSuppressed;
  hybridCredits: SealedHybridCredit[];
  inventory: SealedInventoryEntry[];
  libraries: SealedLibrary[];
  agility: SealedAgility;
  grades: SealedGrades;
  verdict: SealedVerdict;
  score?: SealedScore;
  baseline?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

/**
 * Structural guard for a sealed envelope. Returns true only when the value
 * carries the fields every output must state (verdict, grades, coverage,
 * inventory, findings, provenance) with plausible types. This is not the
 * schema — ajv at build time is — but it fails loudly on corrupt or
 * hand-mangled generated data.
 */
export function isSealedEnvelope(value: unknown): value is SealedSample {
  if (!isRecord(value)) return false;
  if (!isRecord(value.tool) || !isNonEmptyString(value.tool.name) || !isNonEmptyString(value.tool.version)) {
    return false;
  }
  if (!isIsoDate(value.scanTime)) return false;
  if (!isNonEmptyString(value.target)) return false;
  if (value.profile !== "nist" && value.profile !== "cnsa2") return false;

  const verdict = value.verdict;
  if (!isRecord(verdict) || !isNonEmptyString(verdict.verdict) || typeof verdict.ranked !== "boolean") {
    return false;
  }

  const grades = value.grades;
  if (!isRecord(grades)) return false;
  const sec12 = grades.sec12Strength;
  if (!isRecord(sec12) || typeof sec12.red !== "number" || typeof sec12.yellow !== "number") {
    return false;
  }

  const coverage = value.coverage;
  if (
    !isRecord(coverage) ||
    typeof coverage.filesTotal !== "number" ||
    typeof coverage.filesScanned !== "number" ||
    !Array.isArray(coverage.notExamined) ||
    !Array.isArray(coverage.detectedLanguages) ||
    !Array.isArray(coverage.uncoveredLanguages)
  ) {
    return false;
  }

  if (!Array.isArray(value.findings) || !Array.isArray(value.inventory)) return false;
  if (!isRecord(value.agility)) return false;
  if (!Array.isArray(value.libraries) || !Array.isArray(value.hybridCredits)) return false;
  if (!isRecord(value.suppressed) || !Array.isArray(value.suppressed.matches)) return false;
  if (!isRecord(value.standards)) return false;

  return true;
}
