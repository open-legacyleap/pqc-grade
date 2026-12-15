// SPDX-License-Identifier: Apache-2.0
// Task 5.4: config-selected algorithm detection and CBOM presence with
// self-exclusion; third-party CBOM case.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { detectCbomPresence, isPqcgradeCbom } from "../src/lib/extract/cbom.js";
import { extractFromText } from "../src/lib/extract/engine.js";
import { buildAgilityAssessment } from "../src/lib/agility.js";
import { classifyPath } from "../src/lib/pathclass.js";
import { rootPath } from "../src/lib/pkg-root.js";
import type { LibraryEntry } from "../src/types.js";

const FIX = rootPath("test", "fixtures", "agility");

function loadFixture(rel: string): string {
  return readFileSync(join(FIX, rel), "utf8");
}

function filesUnder(relDir: string): Map<string, string> {
  const dir = join(FIX, relDir);
  const files = new Map<string, string>();
  const walk = (d: string, prefix: string): void => {
    for (const entry of readdirSync(d)) {
      const full = join(d, entry);
      const rel = prefix ? `${prefix}/${entry}` : entry;
      if (statSync(full).isDirectory()) walk(full, rel);
      else files.set(rel, readFileSync(full, "utf8"));
    }
  };
  walk(dir, "");
  return files;
}

// ---------------------------------------------------------------------------
// CBOM presence and self-exclusion
// ---------------------------------------------------------------------------

test("cbom: a third-party CBOM counts as present", () => {
  const out = detectCbomPresence(filesUnder("cbom-third-party"));
  assert.equal(out.cbomPresent, true);
  assert.deepEqual(out.cbomFiles, [{ file: "bom.json", excluded: false }]);
});

test("cbom: a PQC Grade-produced CBOM is excluded and does not count", () => {
  const out = detectCbomPresence(filesUnder("cbom-self"));
  assert.equal(out.cbomPresent, false, "self-produced CBOMs never count");
  assert.deepEqual(out.cbomFiles, [{ file: "bom.json", excluded: true }]);
  assert.equal(isPqcgradeCbom(loadFixture("cbom-self/bom.json")), true);
  assert.equal(isPqcgradeCbom(loadFixture("cbom-third-party/bom.json")), false);
});

test("cbom: mixed tree — third-party present, self excluded and listed", () => {
  const files = new Map<string, string>([
    ["reports/bom.json", loadFixture("cbom-third-party/bom.json")],
    ["out/cbom.json", loadFixture("cbom-self/bom.json")],
  ]);
  const out = detectCbomPresence(files);
  assert.equal(out.cbomPresent, true);
  assert.equal(out.cbomFiles.length, 2);
  assert.equal(out.cbomFiles.filter((f) => f.excluded).length, 1);
});

test("cbom: a bom.json without cryptographic assets is not a CBOM", () => {
  const out = detectCbomPresence(filesUnder("cbom-not-a-bom"));
  assert.equal(out.cbomPresent, false);
  assert.deepEqual(out.cbomFiles, []);
});

test("cbom: unparseable JSON naming pqcgrade is still excluded", () => {
  assert.equal(isPqcgradeCbom('{ "metadata": { "tools": [ { "name": "pqcgrade" } '), true);
});

// ---------------------------------------------------------------------------
// Config-selected algorithm detection
// ---------------------------------------------------------------------------

test("config-selected: algorithm read from configuration is flagged with evidence", () => {
  const out = extractFromText({
    path: "src/auth.ts",
    pathClass: classifyPath("src/auth.ts"),
    surface: "js",
    text: loadFixture("config-selected/src/auth.ts"),
  });
  assert.equal(out.configSelected, true);
  assert.equal(out.configSelectedLine, 3, "the config.get('JWT_ALGORITHM') line");
});

test("config-selected: an unrelated env key is not flagged", () => {
  const out = extractFromText({
    path: "src/keys.ts",
    pathClass: classifyPath("src/keys.ts"),
    surface: "js",
    text: loadFixture("config-selected/src/keys.ts"),
  });
  assert.equal(out.configSelected, false);
  assert.equal(out.configSelectedLine, null);
});

// ---------------------------------------------------------------------------
// Agility aggregation
// ---------------------------------------------------------------------------

test("agility: assessment aggregates call sites, config, libraries and CBOM", () => {
  const libraries: LibraryEntry[] = [
    { ecosystem: "npm", name: "tweetnacl", crypto: true, kind: "library", pqcPath: "none" },
    { ecosystem: "go", name: "github.com/cloudflare/circl", crypto: true, kind: "library", pqcPath: "ready" },
  ];
  const assessment = buildAgilityAssessment({
    perFile: [
      { path: "src/auth/a.ts", pathClass: "core", callSite: true, configSelected: true, configSelectedLine: 3 },
      { path: "src/auth/b.ts", pathClass: "core", callSite: true, configSelected: false, configSelectedLine: null },
      { path: "tests/x.test.ts", pathClass: "test", callSite: true, configSelected: false, configSelectedLine: null },
      { path: "src/report/r.ts", pathClass: "non-core", callSite: false, configSelected: false, configSelectedLine: null },
    ],
    libraries,
    cbom: detectCbomPresence(filesUnder("cbom-third-party")),
  });
  assert.equal(assessment.callSiteFiles, 3);
  assert.equal(assessment.coreCallSiteFiles, 2);
  assert.equal(assessment.configSelectedAlgorithms, true);
  assert.deepEqual(assessment.configEvidence, [{ file: "src/auth/a.ts", line: 3 }]);
  assert.deepEqual(assessment.libraryPaths, [
    { name: "github.com/cloudflare/circl", pqcPath: "ready" },
    { name: "tweetnacl", pqcPath: "none" },
  ]);
  assert.equal(assessment.cbomPresent, true);
});