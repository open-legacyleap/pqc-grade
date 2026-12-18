// SPDX-License-Identifier: Apache-2.0
// Task 4.8: per-language fixture gate. The real corpus must pass for every
// v1 language; a planted failing fixture must mark the language failed (and
// therefore uncovered).

import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  runLanguageGate,
  runAllGates,
  enabledLanguages,
  languagesWithRuleData,
  loadGateDecision,
  scanEnabledLanguages,
  type LanguageGatesFile,
} from "../src/lib/fixture-gate.js";
import { buildCoverage } from "../src/lib/coverage.js";
import { rootPath } from "../src/lib/pkg-root.js";

const FIXTURE_ROOT = rootPath("test", "fixtures", "crypto");

test("gate: every v1 language passes against the real fixture corpus", () => {
  const results = runAllGates({ fixtureRoot: FIXTURE_ROOT, checkedAt: "2026-12-15" });
  const languages = languagesWithRuleData();
  assert.ok(languages.includes("java"));
  assert.ok(languages.includes("js"));
  assert.ok(languages.includes("py"));
  assert.ok(languages.includes("go"));
  for (const language of languages) {
    const result = results.find((r) => r.language === language);
    assert.ok(result, `no gate result for ${language}`);
    assert.equal(result.passed, true, `${language} failed: ${result.details}`);
  }
});

test("gate: a planted positive fixture with no findings fails the language", () => {
  const temp = mkdtempSync(join(tmpdir(), "pqcgrade-gate-"));
  try {
    cpSync(join(FIXTURE_ROOT, "js"), join(temp, "js"), { recursive: true });
    // Plant: replace the positive corpus with a file that yields nothing.
    rmSync(join(temp, "js", "positive"), { recursive: true, force: true });
    mkdirSync(join(temp, "js", "positive", "src"), { recursive: true });
    writeFileSync(join(temp, "js", "positive", "src", "quiet.ts"), "// nothing cryptographic here\n");
    const result = runLanguageGate("js", { fixtureRoot: temp, checkedAt: "2026-12-15" });
    assert.equal(result.passed, false);
    assert.match(result.details, /no classical/);
    const enabled = enabledLanguages([result]);
    assert.equal(enabled.has("js"), false, "a failed language must not be enabled");
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});

test("gate: a planted negative fixture that yields findings fails the language", () => {
  const temp = mkdtempSync(join(tmpdir(), "pqcgrade-gate-"));
  try {
    cpSync(join(FIXTURE_ROOT, "py"), join(temp, "py"), { recursive: true });
    // Plant: a negative file that actually calls a classical primitive.
    writeFileSync(
      join(temp, "py", "negative", "app", "sneaky.py"),
      "from cryptography.hazmat.primitives.asymmetric import rsa\nkey = rsa.generate_private_key(public_exponent=65537, key_size=2048)\n",
    );
    const result = runLanguageGate("py", { fixtureRoot: temp, checkedAt: "2026-12-15" });
    assert.equal(result.passed, false);
    assert.match(result.details, /negative fixture yielded/);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});

test("gate: an incomplete corpus fails the language", () => {
  const temp = mkdtempSync(join(tmpdir(), "pqcgrade-gate-"));
  try {
    mkdirSync(join(temp, "go", "positive"), { recursive: true });
    const result = runLanguageGate("go", { fixtureRoot: temp, checkedAt: "2026-12-15" });
    assert.equal(result.passed, false);
    assert.match(result.details, /incomplete/);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});

test("gate: the recorded decision file agrees with the gate run", () => {
  const decision = loadGateDecision();
  assert.ok(decision, "data/language-gates.json must exist (run scripts/run-fixture-gate.mjs)");
  const gates: LanguageGatesFile = decision;
  assert.equal(gates.version, "pqcgrade-language-gates-1");
  const fresh = runAllGates({ fixtureRoot: FIXTURE_ROOT, checkedAt: gates.checkedAt });
  for (const result of fresh) {
    const recorded: { passed: boolean; details: string } | undefined = gates.languages[result.language];
    assert.ok(recorded, `decision file missing ${result.language}`);
    assert.equal(recorded.passed, result.passed, `${result.language} decision drifted`);
  }
  // Scan-time enabled languages come from the decision file.
  const enabled = scanEnabledLanguages();
  assert.ok(enabled.has("java"));
  assert.ok(enabled.has("js"));
  assert.ok(enabled.has("py"));
  assert.ok(enabled.has("go"));
  for (const language of ["csharp", "rust", "delphi"]) {
    const recorded: { passed: boolean; details: string } | undefined = gates.languages[language];
    assert.equal(enabled.has(language), recorded?.passed === true, `${language} enablement must follow the decision`);
  }
});

test("gate: stretch-language enablement is reflected in the coverage output (task 4.9)", () => {
  const decision = loadGateDecision();
  assert.ok(decision);
  // C# and Rust were evaluated against the gate; both passed, so they are
  // enabled and must not appear as uncovered languages.
  assert.equal(decision.languages.csharp?.passed, true, "csharp gate decision");
  assert.equal(decision.languages.rust?.passed, true, "rust gate decision");
  assert.equal(decision.languages.delphi?.passed, true, "delphi gate decision");
  const enabled = scanEnabledLanguages();
  const files = [
    { path: "src/Auth/Token.cs", sizeBytes: 10 },
    { path: "src/auth.rs", sizeBytes: 10 },
    { path: "src/LicenseUnit.pas", sizeBytes: 10 },
  ];
  const coverage = buildCoverage({
    files,
    allFiles: files.map((f) => ({ path: f.path, candidate: true })),
    skipped: [],
    totalCandidates: 3,
    enabledLanguages: enabled,
  });
  const uncovered = coverage.uncoveredLanguages.map((u) => u.language);
  assert.equal(uncovered.includes("csharp"), false, "enabled csharp is not uncovered");
  assert.equal(uncovered.includes("rust"), false, "enabled rust is not uncovered");
  assert.equal(uncovered.includes("delphi"), false, "enabled delphi is not uncovered");

  // Had the gate failed, the same files would be disclosed as uncovered.
  const gated = buildCoverage({
    files,
    allFiles: files.map((f) => ({ path: f.path, candidate: true })),
    skipped: [],
    totalCandidates: 3,
    enabledLanguages: new Set(["java", "js", "py", "go"]),
  });
  const gatedUncovered = gated.uncoveredLanguages.map((u) => u.language);
  assert.ok(gatedUncovered.includes("csharp"));
  assert.ok(gatedUncovered.includes("rust"));
  assert.ok(gatedUncovered.includes("delphi"));
});