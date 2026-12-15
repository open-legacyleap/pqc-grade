// SPDX-License-Identifier: Apache-2.0
// Task 7.3: baseline comparison — added, removed, changed detection and
// verdict change; the suppressions missing-reason error is verified in
// json-report.test.ts and re-checked here end to end.

import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { compareBaseline } from "../src/lib/output/baseline.js";
import { runScan, applySuppressions } from "../src/lib/scan.js";
import { renderJsonReport } from "../src/lib/output/json.js";
import { rootPath } from "../src/lib/pkg-root.js";
import {
  NOT_EXAMINED_SURFACES,
  type Coverage,
  type Finding,
  type ScanResult,
  type VerdictValue,
} from "../src/types.js";

const SCAN_TIME = "2026-12-15T12:00:00.000Z";
const TARGET = rootPath("test", "fixtures", "scan-target");

function minimalResult(findings: Finding[], verdict: VerdictValue, scanTime = SCAN_TIME): ScanResult {
  const coverage: Coverage = {
    filesTotal: 1,
    filesScanned: 1,
    skipped: [],
    scopeLimited: false,
    unreadCandidates: 0,
    detectedLanguages: [{ language: "js", fileCount: 1 }],
    uncoveredLanguages: [],
    notExamined: [...NOT_EXAMINED_SURFACES],
  };
  return {
    tool: { name: "pqcgrade", version: "0.1.0" },
    scanTime,
    target: "fixture",
    profile: "nist",
    standards: {
      version: "2026-12-15",
      editions: [],
      snapshot: { version: "v", date: "2026-12-15", stale: false },
    },
    coverage,
    findings,
    suppressed: { total: 0, matches: [] },
    hybridCredits: [],
    inventory: [],
    libraries: [],
    agility: {
      callSiteFiles: 0,
      coreCallSiteFiles: 0,
      configSelectedAlgorithms: false,
      configEvidence: [],
      libraryPaths: [],
      cbomPresent: false,
      cbomFiles: [],
    },
    grades: { sec11Exposure: 3, sec12Strength: { red: 0, yellow: 0, grade: null }, sec13Agility: 2 },
    verdict: { verdict, ranked: true, confidence: "medium", basis: "estimated" },
  };
}

function finding(overrides: Partial<Finding> & { id: string }): Finding {
  return {
    rule: "rule",
    kind: "call-site",
    algorithm: "RSA",
    use: "unclassified",
    family: "classical-asymmetric",
    file: "src/x.ts",
    line: 1,
    pathClass: { value: "core", basis: "estimated" },
    basis: "estimated",
    citation: { document: "d", section: "s", edition: "e", retrieved: "2026-12-15" },
    ...overrides,
  };
}

test("baseline: added, removed, changed and verdict change detection", () => {
  const baseline = minimalResult(
    [
      finding({ id: "a|src/x.ts|1|RSA" }),
      finding({ id: "b|src/y.ts|2|ECDSA" }),
      finding({ id: "c|src/z.ts|3|DH", severity: "red", weakness: "weak-digest-security-use" }),
    ],
    "migration-owed",
  );
  const current = minimalResult(
    [
      finding({ id: "a|src/x.ts|1|RSA" }),
      finding({ id: "c|src/z.ts|3|DH", severity: "yellow", weakness: "aes-128" }),
      finding({ id: "d|src/w.ts|4|DSA" }),
    ],
    "not-started",
  );

  const comparison = compareBaseline(current, baseline);
  assert.deepEqual(comparison.added, ["d|src/w.ts|4|DSA"]);
  assert.deepEqual(comparison.removed, ["b|src/y.ts|2|ECDSA"]);
  assert.deepEqual(comparison.changed, ["c|src/z.ts|3|DH"]);
  assert.deepEqual(comparison.verdictChange, { from: "migration-owed", to: "not-started" });
  assert.equal(comparison.comparedWith, SCAN_TIME);
});

test("baseline: identical scans produce an empty comparison", () => {
  const result = minimalResult([finding({ id: "a|src/x.ts|1|RSA" })], "migration-owed");
  const comparison = compareBaseline(result, result);
  assert.deepEqual(comparison.added, []);
  assert.deepEqual(comparison.removed, []);
  assert.deepEqual(comparison.changed, []);
  assert.equal(comparison.verdictChange, undefined);
});

test("baseline: end-to-end against a changed fixture tree", () => {
  const dir = mkdtempSync(join(tmpdir(), "pqcgrade-baseline-"));
  try {
    // Baseline: the pristine fixture.
    const baselineResult = runScan({ root: TARGET, profile: "nist", scanTime: SCAN_TIME }).result;
    const baselinePath = join(dir, "baseline.json");
    writeFileSync(baselinePath, renderJsonReport(baselineResult));

    // Current: a copy of the fixture with an extra MD5 password finding.
    const copy = join(dir, "target");
    cpSync(TARGET, copy, { recursive: true });
    writeFileSync(
      join(copy, "src", "legacy.py"),
      "import hashlib\n\ndef login(password):\n    return hashlib.md5(password.encode()).hexdigest()\n",
    );
    const currentResult = runScan({
      root: copy,
      profile: "nist",
      scanTime: SCAN_TIME,
      baselinePath,
    }).result;

    assert.ok(currentResult.baseline, "baseline comparison attached");
    assert.ok(
      currentResult.baseline.added.some((id) => id.includes("py-md5")),
      `the new MD5 finding must be listed as added: ${currentResult.baseline.added.join(", ")}`,
    );
    assert.deepEqual(currentResult.baseline.removed, []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("suppressions: missing reason fails naming the entry (end to end)", () => {
  const result = runScan({ root: TARGET, profile: "nist", scanTime: SCAN_TIME }).result;
  assert.throws(
    () =>
      applySuppressions(result.findings, [
        { rule: "js-md5", path: "src/cache", reason: "   " },
      ]),
    /js-md5/,
  );
});