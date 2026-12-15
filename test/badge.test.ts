// SPDX-License-Identifier: Apache-2.0
// Task 7.6: badge SVG — output for each verdict, refusal rules, accessible
// text, and no third-party names, logos or links.

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { renderBadgeSvg, writeBadge } from "../src/lib/output/badge.js";
import { runScan } from "../src/lib/scan.js";
import { rootPath } from "../src/lib/pkg-root.js";
import {
  NOT_EXAMINED_SURFACES,
  type Coverage,
  type ScanResult,
  type VerdictValue,
} from "../src/types.js";

const SCAN_TIME = "2026-12-15T12:00:00.000Z";

function minimalResult(verdict: VerdictValue, profile: "nist" | "cnsa2" = "nist"): ScanResult {
  const coverage: Coverage = {
    filesTotal: 10,
    filesScanned: 9,
    skipped: [],
    scopeLimited: false,
    unreadCandidates: 0,
    detectedLanguages: [{ language: "js", fileCount: 10 }],
    uncoveredLanguages: [],
    notExamined: [...NOT_EXAMINED_SURFACES],
  };
  return {
    tool: { name: "pqcgrade", version: "0.1.0" },
    scanTime: SCAN_TIME,
    target: "fixture",
    profile,
    standards: { version: "v", editions: [], snapshot: { version: "v", date: "2026-12-15", stale: false } },
    coverage,
    findings: [],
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
    verdict: { verdict, ranked: verdict !== "insufficient-data" && verdict !== "no-crypto-in-source", confidence: "medium", basis: "estimated" },
  };
}

test("badge: states the verdict, profile and scan month", () => {
  const svg = renderBadgeSvg(minimalResult("in-transition"));
  assert.ok(svg.includes("in-transition"));
  assert.ok(svg.includes("NIST"));
  assert.ok(svg.includes("December 2026"));
  assert.ok(svg.includes("CNSA 2.0") === false);
  const cnsa = renderBadgeSvg(minimalResult("in-transition", "cnsa2"));
  assert.ok(cnsa.includes("CNSA 2.0"));
});

test("badge: each ranked verdict is stated; quantum-safe only when earned", () => {
  const verdicts: VerdictValue[] = ["quantum-safe", "in-transition", "migration-owed", "not-started", "no-crypto-in-source"];
  for (const verdict of verdicts) {
    const svg = renderBadgeSvg(minimalResult(verdict));
    assert.ok(svg.includes(verdict), `${verdict} must be stated`);
    if (verdict !== "quantum-safe") {
      assert.equal(svg.includes("quantum-safe"), false, `${verdict} badge must not claim quantum-safe`);
    }
  }
});

test("badge: accessible text states verdict, profile, month and scanned-source coverage", () => {
  const svg = renderBadgeSvg(minimalResult("migration-owed"));
  assert.ok(svg.includes('role="img"'));
  assert.ok(svg.includes("aria-labelledby"));
  assert.match(svg, /<title[^>]*>PQC Grade: migration-owed \(NIST\) — December 2026<\/title>/);
  assert.match(svg, /<desc[^>]*>[^<]*coverage is limited to scanned source[^<]*<\/desc>/);
  assert.ok(svg.includes("9 of 10"));
});

test("badge: no third-party names, logos or links", () => {
  const svg = renderBadgeSvg(minimalResult("quantum-safe"));
  // The upstream product name is assembled from parts so this test file does
  // not itself trip the brand grep (same technique as the release check).
  const upstreamName = ["leap", "score"].join("");
  assert.equal(svg.toLowerCase().includes(upstreamName), false, "no upstream product name");
  assert.equal(svg.includes("<image"), false, "no images");
  assert.equal(svg.includes("<a "), false, "no links");
  // The only URL is the SVG namespace.
  const urls = svg.match(/https?:\/\/[^"\s]+/g) ?? [];
  for (const url of urls) {
    assert.ok(url.startsWith("http://www.w3.org/"), `unexpected URL: ${url}`);
  }
});

test("badge: insufficient-data writes nothing and prints the reason", () => {
  const dir = mkdtempSync(join(tmpdir(), "pqcgrade-badge-"));
  try {
    const path = join(dir, "badge.svg");
    const messages: string[] = [];
    const result = writeBadge(minimalResult("insufficient-data"), path, (m) => messages.push(m));
    assert.equal(result.written, false);
    assert.equal(existsSync(path), false, "no badge file written");
    assert.ok(messages.some((m) => m.includes("insufficient-data")));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("badge: a missing scan result writes nothing and prints the reason", () => {
  const dir = mkdtempSync(join(tmpdir(), "pqcgrade-badge-"));
  try {
    const path = join(dir, "badge.svg");
    const messages: string[] = [];
    const result = writeBadge(null, path, (m) => messages.push(m));
    assert.equal(result.written, false);
    assert.equal(existsSync(path), false);
    assert.ok(messages.some((m) => m.includes("no scan result")));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("badge: a successful write produces the SVG file", () => {
  const dir = mkdtempSync(join(tmpdir(), "pqcgrade-badge-"));
  try {
    const path = join(dir, "badge.svg");
    const messages: string[] = [];
    const result = writeBadge(minimalResult("quantum-safe"), path, (m) => messages.push(m));
    assert.equal(result.written, true);
    assert.equal(messages.length, 0);
    const written = readFileSync(path, "utf8");
    assert.ok(written.startsWith("<svg"));
    assert.ok(written.includes("quantum-safe"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("badge: a failed write prints the error and leaves the result unchanged", () => {
  const dir = mkdtempSync(join(tmpdir(), "pqcgrade-badge-"));
  try {
    // A path whose parent does not exist fails the write.
    const path = join(dir, "no", "such", "dir", "badge.svg");
    const resultBefore = minimalResult("in-transition");
    const verdictBefore = resultBefore.verdict.verdict;
    const messages: string[] = [];
    const result = writeBadge(resultBefore, path, (m) => messages.push(m));
    assert.equal(result.written, false);
    assert.ok(messages.some((m) => m.includes("badge write failed")));
    assert.equal(resultBefore.verdict.verdict, verdictBefore, "the verdict is unchanged");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("badge: the fixture scan produces a badge for its verdict", () => {
  const result = runScan({
    root: rootPath("test", "fixtures", "scan-target"),
    profile: "nist",
    scanTime: SCAN_TIME,
  }).result;
  const svg = renderBadgeSvg(result);
  assert.ok(svg.includes(result.verdict.verdict));
  assert.ok(svg.includes("December 2026"));
});