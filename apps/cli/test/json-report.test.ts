// SPDX-License-Identifier: Apache-2.0
// Task 7.1: JSON report writer — schema validation and byte-identical repeat
// runs with a fixed scan time; suppressions file with mandatory reasons.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Ajv } from "ajv";

import { runScan, applySuppressions, sortFindings } from "../src/lib/scan.js";
import { renderJsonReport } from "../src/lib/output/json.js";
import { rootPath } from "../src/lib/pkg-root.js";
import type { ScanResult } from "../src/types.js";

const TARGET = rootPath("test", "fixtures", "scan-target");
const SCAN_TIME = "2026-12-15T12:00:00.000Z";

const schema = JSON.parse(readFileSync(rootPath("schemas", "result.schema.json"), "utf8"));
const ajv = new Ajv({ allErrors: true, strict: false });
const validate = ajv.compile(schema);

function scan(overrides: Partial<Parameters<typeof runScan>[0]> = {}): ScanResult {
  return runScan({ root: TARGET, profile: "nist", scanTime: SCAN_TIME, ...overrides }).result;
}

test("json report: validates against the result schema", () => {
  const result = scan();
  const json = JSON.parse(renderJsonReport(result)) as { tool: { name: string }; scanTime: string };
  const ok = validate(json);
  assert.ok(ok, JSON.stringify(validate.errors, null, 2));
  assert.equal(json.tool.name, "pqcgrade");
  assert.equal(json.scanTime, SCAN_TIME);
});

test("json report: byte-identical repeat runs with a fixed scan time", () => {
  const first = renderJsonReport(scan());
  const second = renderJsonReport(scan());
  assert.equal(first, second, "identical input and options produce byte-identical JSON");
});

test("json report: findings are sorted by severity, path class, file, line, rule", () => {
  const result = scan();
  const severityRank = (f: ScanResult["findings"][number]): number =>
    f.severity === "red" ? 0 : f.severity === "yellow" ? 1 : f.severity === "info" ? 2 : 3;
  const classOrder = ["core", "non-core", "test", "fixture", "vendored", "example"];
  let prev: [number, number, string, number, string] | null = null;
  for (const f of result.findings) {
    const key: [number, number, string, number, string] = [
      severityRank(f),
      classOrder.indexOf(f.pathClass.value),
      f.file,
      f.line,
      f.rule,
    ];
    if (prev) {
      for (let i = 0; i < key.length; i++) {
        const before = prev[i]!;
        const after = key[i]!;
        if (after < before) {
          assert.fail(`findings out of order at ${f.file}:${f.line} (${f.rule})`);
        }
        if (after > before) break;
      }
    }
    prev = key;
  }
  // The fixture's deterministic content yields a stable list.
  assert.ok(result.findings.length > 0);
});

test("json report: the fixture scan carries the expected honesty fields", () => {
  const result = scan();
  // Coverage is always present.
  assert.ok(result.coverage.notExamined.length > 0);
  assert.ok(result.coverage.detectedLanguages.length > 0);
  // The hybrid TLS group is credited, not counted.
  assert.ok(result.hybridCredits.length >= 1);
  assert.equal(
    result.findings.some((f) => f.kind === "tls-config" && f.family === "classical-asymmetric"),
    false,
  );
  // The cache-key MD5 is suppressed with a reason, not dropped silently.
  assert.ok(result.suppressed.total >= 1);
  assert.ok(result.suppressed.matches.some((m) => m.source === "context"));
  // The verdict and grades are present.
  assert.ok(result.verdict.verdict.length > 0);
  assert.notEqual(result.verdict.confidence, "high");
  // No score unless requested.
  assert.equal(result.score, undefined);
});

test("json report: score appears only when requested", () => {
  const result = scan({ requestScore: true });
  assert.ok(result.score);
  assert.equal(result.score.basis, "estimated");
});

test("suppressions: a missing reason fails the run naming the entry", () => {
  const result = scan();
  assert.throws(
    () =>
      applySuppressions(result.findings, [
        { rule: "js-md5", path: "src/cache/etag.ts", reason: "" },
      ]),
    /missing a reason/,
  );
});

test("suppressions: a valid suppression moves the finding and keeps the reason", () => {
  const result = scan();
  const { kept, suppressed } = applySuppressions(result.findings, [
    { rule: "js-keypair", path: "tests/jwt.test.ts", reason: "test-only key generation" },
  ]);
  assert.equal(kept.some((f) => f.rule === "js-keypair" && f.file === "tests/jwt.test.ts"), false);
  assert.ok(suppressed.some((m) => m.rule === "js-keypair" && m.reason === "test-only key generation" && m.source === "suppressions-file"));
});

test("scan pipeline: suppressions file is applied end to end", () => {
  const result = runScan({
    root: TARGET,
    profile: "nist",
    scanTime: SCAN_TIME,
    suppressions: [{ rule: "js-keypair", path: "tests/jwt.test.ts", reason: "test-only" }],
  }).result;
  assert.equal(result.findings.some((f) => f.rule === "js-keypair" && f.file === "tests/jwt.test.ts"), false);
  assert.ok(result.suppressed.matches.some((m) => m.source === "suppressions-file"));
});

test("sortFindings: pure and deterministic", () => {
  const result = scan();
  const sorted = sortFindings(result.findings);
  assert.deepEqual(sortFindings(sorted), sorted);
});

// pqc-readiness-verdict spec, Strength scenario "AES-128 under NIST profile":
// no Yellow strength finding is raised and AES-128 appears only in the
// inventory. The js fixture uses aes-128-cbc (rule js-aes128, weakness
// aes-128 — a CNSA 2.0-only Yellow class).
test("Strength scenario: AES-128 under NIST appears only in the inventory", () => {
  const jsFixture = rootPath("test", "fixtures", "crypto", "js", "positive");
  const nist = runScan({ root: jsFixture, profile: "nist", scanTime: SCAN_TIME }).result;
  const cnsa2 = runScan({ root: jsFixture, profile: "cnsa2", scanTime: SCAN_TIME }).result;

  const aes128Yellow = (r: ScanResult): ScanResult["findings"] =>
    r.findings.filter((f) => f.severity === "yellow" && f.weakness === "aes-128");

  assert.ok(aes128Yellow(cnsa2).length > 0, "CNSA 2.0 raises the AES-128 Yellow finding");
  assert.equal(aes128Yellow(nist).length, 0, "NIST raises no AES-128 Yellow finding");

  // The algorithm stays visible in the inventory under both profiles.
  assert.ok(
    nist.inventory.some((e) => e.algorithm === "AES-128"),
    "AES-128 appears in the NIST inventory",
  );
  assert.ok(
    cnsa2.inventory.some((e) => e.algorithm === "AES-128"),
    "AES-128 appears in the CNSA 2.0 inventory",
  );

  // The CBOM keeps every occurrence regardless of profile visibility.
  const nistRun = runScan({ root: jsFixture, profile: "nist", scanTime: SCAN_TIME });
  assert.ok(
    nistRun.cbomFindings.some((f) => f.severity === "yellow" && f.weakness === "aes-128"),
    "the complete detection record keeps the AES-128 finding for the CBOM",
  );
});