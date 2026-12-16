// SPDX-License-Identifier: Apache-2.0
// Task 7.2: Markdown and HTML renderers — golden-file tests, three-format
// agreement, report order, and honest empty results.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runScan } from "../src/lib/scan.js";
import { renderMarkdownReport } from "../src/lib/output/markdown.js";
import { renderHtmlReport } from "../src/lib/output/html.js";
import { renderJsonReport } from "../src/lib/output/json.js";
import { rootPath } from "../src/lib/pkg-root.js";
import type { ScanResult } from "../src/types.js";

const SCAN_TIME = "2026-12-15T12:00:00.000Z";
const GOLDEN_DIR = rootPath("test", "golden");

function scanFixture(): ScanResult {
  // A relative target keeps the golden files portable across machines.
  return runScan({
    root: join("test", "fixtures", "scan-target"),
    profile: "nist",
    scanTime: SCAN_TIME,
  }).result;
}

test("markdown report matches the golden file", () => {
  const golden = readFileSync(join(GOLDEN_DIR, "report.md"), "utf8");
  assert.equal(renderMarkdownReport(scanFixture()), golden);
});

test("html report matches the golden file", () => {
  const golden = readFileSync(join(GOLDEN_DIR, "report.html"), "utf8");
  assert.equal(renderHtmlReport(scanFixture()), golden);
});

test("both human-readable formats state the pinned source editions", () => {
  const result = scanFixture();
  const md = renderMarkdownReport(result);
  const html = renderHtmlReport(result);
  assert.ok(md.includes("## Standards sources"), "markdown states its sources");
  assert.ok(html.includes("<h2>Standards sources</h2>"), "html states its sources");
  for (const edition of result.standards.editions) {
    assert.ok(md.includes(edition.edition), `markdown lists ${edition.id}'s edition`);
    assert.ok(md.includes(edition.verification), `markdown lists ${edition.id}'s state`);
    assert.ok(html.includes(edition.edition), `html lists ${edition.id}'s edition`);
    assert.ok(html.includes(edition.verification), `html lists ${edition.id}'s state`);
  }
  // The source list closes the report, after the measured-and-estimated section.
  assert.ok(md.indexOf("## Standards sources") > md.indexOf("## Measured and estimated"));
  assert.ok(html.indexOf("<h2>Standards sources</h2>") > html.indexOf("<h2>Measured and estimated</h2>"));
});

test("all three formats agree on verdict, counts and coverage", () => {
  const result = scanFixture();
  const json = JSON.parse(renderJsonReport(result));
  const md = renderMarkdownReport(result);
  const html = renderHtmlReport(result);

  // Verdict and profile appear in all three.
  for (const doc of [md, html]) {
    assert.ok(doc.includes(result.verdict.verdict), "verdict present");
    assert.ok(doc.includes(result.profile), "profile present");
  }
  assert.equal(json.verdict.verdict, result.verdict.verdict);

  // Finding counts agree between JSON and the rendered sections.
  const red = result.findings.filter((f) => f.severity === "red").length;
  const yellow = result.findings.filter((f) => f.severity === "yellow").length;
  assert.ok(md.includes(`Red (${red})`));
  assert.ok(md.includes(`Yellow (${yellow})`));
  assert.ok(html.includes(`Red (${red})`));
  assert.ok(html.includes(`Yellow (${yellow})`));
  assert.equal(json.findings.length, result.findings.length);

  // Coverage numbers agree.
  assert.ok(md.includes(`${result.coverage.filesScanned} of ${result.coverage.filesTotal}`));
  assert.ok(html.includes(`${result.coverage.filesScanned} of ${result.coverage.filesTotal}`));
});

test("report order: verdict, coverage, inventory, findings, agility", () => {
  const md = renderMarkdownReport(scanFixture());
  const verdictIdx = md.indexOf("**Verdict:**");
  const coverageIdx = md.indexOf("## Coverage");
  const inventoryIdx = md.indexOf("## Inventory");
  const findingsIdx = md.indexOf("## Findings");
  const agilityIdx = md.indexOf("## Agility");
  assert.ok(verdictIdx >= 0 && verdictIdx < coverageIdx);
  assert.ok(coverageIdx < inventoryIdx);
  assert.ok(inventoryIdx < findingsIdx);
  assert.ok(findingsIdx < agilityIdx);
  // Findings order: Red before Yellow before quantum-vulnerable before PQC.
  const redIdx = md.indexOf("### Red (");
  const yellowIdx = md.indexOf("### Yellow (");
  const quantumIdx = md.indexOf("### Quantum-vulnerable (");
  const pqcIdx = md.indexOf("### PQC (");
  assert.ok(redIdx < yellowIdx && yellowIdx < quantumIdx && quantumIdx < pqcIdx);
});

test("score appears after the verdict and is labelled estimated", () => {
  const result = runScan({
    root: join("test", "fixtures", "scan-target"),
    profile: "nist",
    scanTime: SCAN_TIME,
    requestScore: true,
  }).result;
  const md = renderMarkdownReport(result);
  assert.ok(result.score);
  const scoreIdx = md.indexOf("**Score:**");
  const verdictIdx = md.indexOf("**Verdict:**");
  assert.ok(verdictIdx < scoreIdx, "score appears after the verdict");
  assert.match(md.slice(scoreIdx, scoreIdx + 120), /estimated/);
});

test("empty scan: honest empty inventory and not-examined list", () => {
  const dir = mkdtempSync(join(tmpdir(), "pqcgrade-empty-"));
  try {
    const result = runScan({ root: dir, profile: "nist", scanTime: SCAN_TIME }).result;
    const md = renderMarkdownReport(result);
    assert.equal(result.verdict.verdict, "no-crypto-in-source");
    assert.ok(md.includes("not evidence that no cryptography is used"));
    // Not-examined surfaces are listed on every run regardless of result.
    for (const surface of result.coverage.notExamined) {
      assert.ok(md.includes(surface), `not-examined surface listed: ${surface}`);
    }
    const html = renderHtmlReport(result);
    assert.ok(html.includes("not evidence that no cryptography is used"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("evidence per finding: file, line, rule, path class, basis and citation", () => {
  const md = renderMarkdownReport(scanFixture());
  // The header row carries every evidence column.
  assert.ok(md.includes("| File:line | Rule | Algorithm | Path class | Basis | Citation |"));
  // A concrete finding row shows the evidence.
  assert.ok(md.includes("src/auth/jwt.ts:4"));
  assert.ok(md.includes("js-keypair"));
  assert.match(md, /NIST IR 8547 Table 2 and Table 4 \(October 2026\)/);
});