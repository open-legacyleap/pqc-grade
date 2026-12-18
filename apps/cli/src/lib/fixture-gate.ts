// SPDX-License-Identifier: Apache-2.0
// Per-language fixture gate (task 4.8; crypto-standards-data spec).
//
// A language's rules are enabled only when its fixture corpus passes: the
// positive fixture must yield at least one classical (quantum-vulnerable)
// finding, and the negative fixture must yield no quantum or strength
// findings. A language below the gate is reported uncovered, not scanned.
//
// The gate runs at build/release time (scripts/run-fixture-gate.mjs writes
// the decision to data/language-gates.json); scans read the recorded decision
// so they stay offline and deterministic.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { extractFromText } from "./extract/engine.js";
import { languageOf } from "./languages.js";
import { classifyPath } from "./pathclass.js";
import { walkTree } from "./walk.js";
import { loadRules } from "./rules.js";
import { rootPath } from "./pkg-root.js";
import type { Finding } from "../types.js";

export interface LanguageGateResult {
  language: string;
  passed: boolean;
  /** Why the gate passed or failed (recorded in the decision file). */
  details: string;
  checkedAt: string;
}

export interface FixtureGateOptions {
  /** Fixture corpus root; defaults to the repo's test/fixtures/crypto. */
  fixtureRoot?: string;
  /** ISO date recorded on the result. */
  checkedAt?: string;
}

const DEFAULT_FIXTURE_ROOT = rootPath("test", "fixtures", "crypto");

function extractDirFiles(absDir: string, relPrefix: string): Finding[] {
  if (!existsSync(absDir)) return [];
  const walk = walkTree(absDir);
  const findings: Finding[] = [];
  for (const file of walk.files) {
    const rel = `${relPrefix}/${file.path}`;
    const info = languageOf(rel);
    const text = readFileSync(join(absDir, file.path), "utf8");
    const out = extractFromText({
      path: rel,
      pathClass: classifyPath(rel),
      surface: info.family ?? "config",
      text,
    });
    findings.push(...out.findings);
  }
  return findings;
}

/** Run the fixture gate for one language. */
export function runLanguageGate(language: string, options: FixtureGateOptions = {}): LanguageGateResult {
  const fixtureRoot = options.fixtureRoot ?? DEFAULT_FIXTURE_ROOT;
  const checkedAt = options.checkedAt ?? new Date().toISOString().slice(0, 10);
  const positiveDir = join(fixtureRoot, language, "positive");
  const negativeDir = join(fixtureRoot, language, "negative");

  if (!existsSync(positiveDir) || !existsSync(negativeDir)) {
    return {
      language,
      passed: false,
      details: `fixture corpus incomplete (missing ${existsSync(positiveDir) ? "negative" : "positive"} directory)`,
      checkedAt,
    };
  }

  const positive = extractDirFiles(positiveDir, `${language}/positive`);
  const quantumPositive = positive.filter((f) => f.family === "classical-asymmetric");
  if (quantumPositive.length === 0) {
    return {
      language,
      passed: false,
      details: "positive fixture yielded no classical (quantum-vulnerable) finding",
      checkedAt,
    };
  }

  const negative = extractDirFiles(negativeDir, `${language}/negative`);
  const quantumNegative = negative.filter((f) => f.family === "classical-asymmetric");
  const weakNegative = negative.filter((f) => f.severity === "red" || f.severity === "yellow");
  if (quantumNegative.length > 0 || weakNegative.length > 0) {
    return {
      language,
      passed: false,
      details: `negative fixture yielded ${quantumNegative.length} quantum and ${weakNegative.length} strength findings`,
      checkedAt,
    };
  }

  return {
    language,
    passed: true,
    details: `positive fixture yielded ${quantumPositive.length} classical findings; negative fixture clean`,
    checkedAt,
  };
}

/** Languages that have rule data (before gating). */
export function languagesWithRuleData(): string[] {
  const data = loadRules();
  const surfaces = new Set<string>();
  for (const rule of data.rules) {
    if (["java", "js", "py", "go", "csharp", "rust", "delphi"].includes(rule.surface)) {
      surfaces.add(rule.surface);
    }
  }
  return [...surfaces].sort();
}

/** Run the gate for every language with rule data. */
export function runAllGates(options: FixtureGateOptions = {}): LanguageGateResult[] {
  return languagesWithRuleData().map((language) => runLanguageGate(language, options));
}

/** Languages enabled by the gate decision (passed). */
export function enabledLanguages(results: LanguageGateResult[]): Set<string> {
  return new Set(results.filter((r) => r.passed).map((r) => r.language));
}

/** The recorded decision file, if present. */
export interface LanguageGatesFile {
  version: string;
  checkedAt: string;
  fixtureCorpus: string;
  languages: Record<string, { passed: boolean; details: string }>;
}

export function loadGateDecision(): LanguageGatesFile | null {
  try {
    return JSON.parse(
      readFileSync(rootPath("data", "language-gates.json"), "utf8"),
    ) as LanguageGatesFile;
  } catch {
    return null;
  }
}

/**
 * Enabled languages for a scan: from the recorded gate decision when present,
 * otherwise the ungated v1 languages (java, js, py, go) — stretch languages
 * (csharp, rust) require a passing recorded decision.
 */
export function scanEnabledLanguages(): Set<string> {
  const decision = loadGateDecision();
  if (decision) {
    return new Set(
      Object.entries(decision.languages)
        .filter(([, info]) => info.passed)
        .map(([language]) => language),
    );
  }
  return new Set(["java", "js", "py", "go"]);
}