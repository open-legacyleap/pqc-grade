// SPDX-License-Identifier: Apache-2.0
// The scan pipeline (design D2): walk → extractors → findings → inventory →
// profile evaluation → verdict (+ optional score) → result.
//
// Pure over the filesystem: reads files as data only, never executes anything
// from the target tree, never opens a network connection, and is deterministic
// for identical input and options (scan time is injectable).

import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  type Coverage,
  type Finding,
  type HybridCredit,
  type Profile,
  type ScanResult,
  type SuppressedMatch,
  type WeaknessKind,
} from "../types.js";
import { walkTree, type WalkResult } from "./walk.js";
import { languageOf, isKeyMaterialPath, isKeystorePath } from "./languages.js";
import { classifyPath } from "./pathclass.js";
import { loadRules, engineRegex, type RuleData } from "./rules.js";
import { extractFromText } from "./extract/engine.js";
import { extractKeyMaterial, isKeyMaterialFile } from "./extract/key-material.js";
import { detectCbomPresence } from "./extract/cbom.js";
import { buildLibraryScan } from "./libraries/index.js";
import { snapshotMeta, snapshotStale, loadSnapshot } from "./libraries/snapshot.js";
import { buildCoverage } from "./coverage.js";
import { buildAgilityAssessment, type PerFileAgilityInput } from "./agility.js";
import { evaluateScan } from "./evaluate/index.js";
import { compareBaseline } from "./output/baseline.js";
import { loadStandards, type StandardsData } from "./standards.js";
import { scanEnabledLanguages } from "./fixture-gate.js";
import { VERSION } from "../version.js";

/** Manifest and lockfile names read for the library surface. */
const MANIFEST_NAMES = new Set([
  "package.json",
  "package-lock.json",
  "npm-shrinkwrap.json",
  "yarn.lock",
  "pnpm-lock.yaml",
  "pyproject.toml",
  "poetry.lock",
  "uv.lock",
  "pom.xml",
  "build.gradle",
  "build.gradle.kts",
  "gradle.lockfile",
  "dependencies.lock",
  "go.mod",
  "go.sum",
]);

function basename(path: string): string {
  return path.split("/").pop() ?? path;
}

function isManifestOrLockfile(path: string): boolean {
  const base = basename(path);
  return MANIFEST_NAMES.has(base) || /^requirements[^/]*\.txt$/.test(base);
}

/** Whether the pipeline processes this file (source surface, key material, CBOM or manifest). */
export function isScanCandidate(path: string, rules: RuleData): boolean {
  if (isManifestOrLockfile(path)) return true;
  if (isKeyMaterialFile(path)) return true;
  const info = languageOf(path);
  if (info.family !== null || info.surface !== null) return true;
  return engineRegex(rules, "cbomFile").test(path);
}

export interface ScanOptions {
  /** Scan root (local path). */
  root: string;
  /** Evaluation profile. */
  profile: Profile;
  /** ISO scan time; injectable for deterministic tests. */
  scanTime?: string;
  /** Request the optional estimated score. */
  requestScore?: boolean;
  /** Optional suppressions file (JSON: [{rule, path, reason}]). */
  suppressions?: SuppressionEntry[];
  /** Path to a previous JSON result for baseline comparison. */
  baselinePath?: string;
  /** Per-file size cap override. */
  maxFileBytes?: number;
  /** Total byte budget override. */
  maxTotalBytes?: number;
}

export interface SuppressionEntry {
  rule: string;
  /** Exact file path or directory prefix. */
  path: string;
  /** Mandatory reason. */
  reason: string;
}

export interface ScanRunOutput {
  result: ScanResult;
  walk: WalkResult;
  /**
   * The complete detection record, before profile visibility filtering.
   * The CBOM is a profile-independent bill of materials: it documents every
   * occurrence found in the scanned cryptography, including Yellow classes
   * that the selected profile does not raise as findings.
   */
  cbomFindings: Finding[];
}

/** Deterministic findings order: severity, path class, file, line, rule id. */
export function sortFindings(findings: Finding[]): Finding[] {
  const severityRank = (f: Finding): number =>
    f.severity === "red" ? 0 : f.severity === "yellow" ? 1 : f.severity === "info" ? 2 : 3;
  const classRank = (f: Finding): number => {
    const idx = ["core", "non-core", "test", "fixture", "vendored", "example"].indexOf(f.pathClass.value);
    return idx === -1 ? 99 : idx;
  };
  return [...findings].sort(
    (a, b) =>
      severityRank(a) - severityRank(b) ||
      classRank(a) - classRank(b) ||
      (a.file < b.file ? -1 : a.file > b.file ? 1 : 0) ||
      a.line - b.line ||
      a.rule.localeCompare(b.rule),
  );
}

/** Apply the suppressions file; throws when an entry lacks a reason. */
export function applySuppressions(
  findings: Finding[],
  suppressions: SuppressionEntry[],
): { kept: Finding[]; suppressed: SuppressedMatch[] } {
  const kept: Finding[] = [];
  const suppressed: SuppressedMatch[] = [];
  for (const entry of suppressions) {
    if (typeof entry.reason !== "string" || entry.reason.trim() === "") {
      throw new Error(
        `suppression entry for rule '${entry.rule}' path '${entry.path}' is missing a reason`,
      );
    }
  }
  for (const finding of findings) {
    const match = suppressions.find(
      (s) =>
        s.rule === finding.rule &&
        (finding.file === s.path || finding.file.startsWith(s.path.endsWith("/") ? s.path : `${s.path}/`)),
    );
    if (match) {
      suppressed.push({
        rule: finding.rule,
        file: finding.file,
        line: finding.line,
        reason: match.reason,
        source: "suppressions-file",
      });
    } else {
      kept.push(finding);
    }
  }
  return { kept, suppressed };
}

/**
 * Yellow strength findings for CNSA-2.0-only classes (AES-128, SHA-256 in
 * signatures or KDF, P-256) are raised only under the CNSA 2.0 profile
 * (pqc-readiness-verdict spec, Strength). Under the NIST profile those
 * algorithms appear in the inventory only — no Yellow finding is raised.
 * The class set is derived from the cited strength data, never hardcoded:
 * a strength rule that applies to CNSA 2.0 but not to NIST marks its
 * weakness as a CNSA-only Yellow class.
 */
function cnsaOnlyYellowWeaknesses(standards: StandardsData): Set<WeaknessKind> {
  const set = new Set<WeaknessKind>();
  for (const rule of standards.strengthRules) {
    if (rule.profiles.includes("cnsa2") && !rule.profiles.includes("nist")) {
      set.add(rule.weakness);
    }
  }
  return set;
}

/** The findings a profile raises: CNSA-only Yellow classes are suppressed under NIST. */
function reportedFindings(
  findings: Finding[],
  profile: Profile,
  standards: StandardsData,
): Finding[] {
  if (profile !== "nist") return findings;
  const cnsaOnly = cnsaOnlyYellowWeaknesses(standards);
  if (cnsaOnly.size === 0) return findings;
  return findings.filter(
    (f) => !(f.severity === "yellow" && f.weakness !== undefined && cnsaOnly.has(f.weakness)),
  );
}

/** Run the full scan pipeline. */
export function runScan(options: ScanOptions): ScanRunOutput {
  const standards = loadStandards();
  const rules = loadRules();
  const scanTime = options.scanTime ?? new Date().toISOString();
  const scanMs = Date.parse(scanTime);

  // 1. Walk the tree (deterministic order, caps, binary detection).
  const walk = walkTree(options.root, {
    maxFileBytes: options.maxFileBytes,
    maxTotalBytes: options.maxTotalBytes,
    isCandidate: (path) => isScanCandidate(path, rules),
  });

  // 2. Read and extract each candidate file.
  const findings: Finding[] = [];
  const suppressed: SuppressedMatch[] = [];
  const hybridCredits: HybridCredit[] = [];
  const perFile: PerFileAgilityInput[] = [];
  const libraryFiles = new Map<string, string>();
  const cbomFiles = new Map<string, string>();
  const readErrors: { path: string; reason: "read-error" }[] = [];

  for (const file of walk.files) {
    const fullPath = join(options.root, file.path);
    let content: Buffer;
    try {
      content = readFileSync(fullPath);
    } catch {
      readErrors.push({ path: file.path, reason: "read-error" });
      continue;
    }

    // Manifests and lockfiles feed the library surface only.
    if (isManifestOrLockfile(file.path)) {
      libraryFiles.set(file.path, content.toString("utf8"));
      continue;
    }

    // Committed key / certificate material: algorithm and size only.
    if (isKeyMaterialFile(file.path)) {
      const keyFindings = extractKeyMaterial({
        path: file.path,
        pathClass: classifyPath(file.path),
        buffer: content,
      });
      findings.push(...keyFindings);
      perFile.push({
        path: file.path,
        pathClass: classifyPath(file.path),
        callSite: false,
        configSelected: false,
        configSelectedLine: null,
      });
      continue;
    }

    // CBOM files feed presence detection only.
    if (engineRegex(rules, "cbomFile").test(file.path)) {
      cbomFiles.set(file.path, content.toString("utf8"));
      continue;
    }

    // Source, TLS, SSH, IaC and config surfaces.
    const info = languageOf(file.path);
    const surface = info.family ?? info.surface ?? "config";
    const text = content.toString("utf8");
    const out = extractFromText({
      path: file.path,
      pathClass: classifyPath(file.path),
      surface,
      text,
    });
    findings.push(...out.findings);
    suppressed.push(...out.suppressed);
    hybridCredits.push(...out.hybridCredits);
    perFile.push({
      path: file.path,
      pathClass: classifyPath(file.path),
      callSite: out.callSite,
      configSelected: out.configSelected,
      configSelectedLine: out.configSelectedLine,
    });
  }

  // 3. Suppressions file (mandatory reasons).
  let keptFindings = findings;
  if (options.suppressions && options.suppressions.length > 0) {
    const applied = applySuppressions(findings, options.suppressions);
    keptFindings = applied.kept;
    suppressed.push(...applied.suppressed);
  }

  // 4. Libraries and CBOM presence.
  const libraryScan = buildLibraryScan(libraryFiles);
  const cbom = detectCbomPresence(cbomFiles);

  // 5. Coverage (enabled languages come from the recorded fixture-gate decision).
  const enabled = scanEnabledLanguages();
  const coverage: Coverage = buildCoverage({
    files: walk.files.filter((f) => !readErrors.some((e) => e.path === f.path)),
    allFiles: walk.allFiles,
    skipped: [
      ...walk.skipped,
      ...readErrors.map((e) => ({ path: e.path, reason: e.reason })),
    ],
    totalCandidates: walk.totalCandidates,
    enabledLanguages: enabled,
  });

  // 6. Agility and evaluation.
  const agility = buildAgilityAssessment({ perFile, libraries: libraryScan.libraries, cbom });
  const evaluation = evaluateScan({
    findings: keptFindings,
    coverage,
    libraries: libraryScan.libraries,
    agility,
    hybridCredits,
    profile: options.profile,
    standards,
    scoring: standards.scoring,
    requestScore: options.requestScore ?? false,
  });

  // 7. Assemble the deterministic result. The inventory, grades and verdict
  // were evaluated over the complete detection record; the result's findings
  // list carries only what the selected profile raises (Strength: CNSA-only
  // Yellow classes are not raised under NIST). The CBOM keeps the complete
  // record via ScanRunOutput.cbomFindings.
  const snapshot = snapshotMeta();
  const sorted = sortFindings(reportedFindings(keptFindings, options.profile, standards));
  const result: ScanResult = {
    tool: { name: "pqcgrade", version: VERSION },
    scanTime,
    target: options.root,
    profile: options.profile,
    standards: {
      version: standards.version,
      editions: standards.editions,
      snapshot: {
        version: snapshot.version,
        date: snapshot.date,
        stale: snapshotStale(scanMs),
      },
    },
    coverage,
    findings: sorted,
    suppressed: { total: suppressed.length, matches: suppressed },
    hybridCredits,
    inventory: evaluation.inventory,
    libraries: libraryScan.libraries,
    agility,
    grades: evaluation.grades,
    verdict: evaluation.verdict,
    ...(evaluation.score ? { score: evaluation.score } : {}),
  };

  // 8. Baseline comparison, when requested.
  if (options.baselinePath) {
    const baselineResult = JSON.parse(readFileSync(options.baselinePath, "utf8")) as ScanResult;
    result.baseline = compareBaseline(result, baselineResult);
  }

  return { result, walk, cbomFindings: sortFindings(keptFindings) };
}