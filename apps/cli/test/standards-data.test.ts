// SPDX-License-Identifier: Apache-2.0
// Task 2.2: standards data citation checks. The real data must pass, and a
// planted uncited row must fail — proving the check works.
// Task 2.4: the exposure-zero score cap constant is read and documented here.
// Task 2.5: the release gate fails on unverified editions (planted data).

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, cpSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  loadStandards,
  loadStandardsFrom,
  standardsProblems,
  citationProblems,
  unverifiedEditions,
  strengthRulesForProfile,
  statusRowFor,
} from "../src/lib/standards.js";
import type { StatusRow, StrengthRule, WeaknessKind } from "../src/types.js";
import { rootPath } from "../src/lib/pkg-root.js";

const dataDir = rootPath("data", "standards");

test("standards: bundled data loads and every row is cited", () => {
  const data = loadStandards();
  assert.equal(standardsProblems(data).length, 0);
  assert.ok(data.status.nist.length >= 20, "nist status table should be populated");
  assert.ok(data.status.cnsa2.length >= 20, "cnsa2 status table should be populated");
  assert.ok(data.strengthRules.length >= 10, "strength rules should be populated");
});

test("standards: planted uncited status row fails validation", () => {
  const data = loadStandards();
  // Plant a row with no citation, as if added to the data file. The cast
  // bypasses the compile-time requirement; the runtime validator must catch it.
  data.status.nist.push({
    algorithm: "PlantedAlgo",
    family: "other",
    quantumVulnerable: false,
    status: "planted",
    // citation deliberately missing
  } as unknown as StatusRow);
  const problems = standardsProblems(data);
  assert.ok(problems.length > 0, "planted uncited row must produce problems");
  assert.ok(
    problems.some((p) => p.includes("PlantedAlgo") && p.includes("citation")),
    `problem must name the planted row: ${JSON.stringify(problems)}`,
  );
});

test("standards: planted uncited strength rule fails validation", () => {
  const data = loadStandards();
  data.strengthRules.push({
    id: "planted-rule",
    weakness: "static-iv",
    severity: "red",
    algorithms: ["*"],
    profiles: ["nist"],
    // citation deliberately missing
  } as unknown as StrengthRule);
  const problems = standardsProblems(data);
  assert.ok(
    problems.some((p) => p.includes("planted-rule")),
    `problem must name the planted rule: ${JSON.stringify(problems)}`,
  );
});

test("standards: citation validator rejects empty fields and bad dates", () => {
  const problems = citationProblems(
    { document: "", section: "x", edition: "", retrieved: "15-12-2026" },
    "row X",
  );
  assert.ok(problems.some((p) => p.includes("citation.document")));
  assert.ok(problems.some((p) => p.includes("citation.edition")));
  assert.ok(problems.some((p) => p.includes("YYYY-MM-DD")));
  assert.deepEqual(citationProblems(undefined, "row Y"), ["row Y: missing citation"]);
});

test("standards: key algorithms have status rows under both profiles", () => {
  const data = loadStandards();
  for (const profile of ["nist", "cnsa2"] as const) {
    for (const algorithm of ["RSA", "ECDSA", "ML-KEM", "ML-DSA", "SLH-DSA", "AES", "SHA-1", "MD5"]) {
      const row = statusRowFor(data, profile, algorithm);
      assert.ok(row !== undefined, `${algorithm} missing under ${profile}`);
      assert.ok(row.citation.document.length > 0);
    }
  }
});

test("standards: red rules apply under both profiles, yellow under cnsa2 only", () => {
  const data = loadStandards();
  const nistRules = strengthRulesForProfile(data, "nist");
  const cnsa2Rules = strengthRulesForProfile(data, "cnsa2");
  assert.ok(nistRules.every((r) => r.severity === "red"), "nist must only raise red rules");
  assert.ok(cnsa2Rules.some((r) => r.severity === "red"), "cnsa2 must raise red rules");
  assert.ok(cnsa2Rules.some((r) => r.severity === "yellow"), "cnsa2 must raise yellow rules");
  const redWeaknesses = new Set(nistRules.map((r) => r.weakness));
  const requiredRed: WeaknessKind[] = [
    "weak-digest-security-use",
    "legacy-cipher",
    "ecb-mode",
    "short-rsa",
    "static-iv",
  ];
  for (const w of requiredRed) {
    assert.ok(redWeaknesses.has(w), `missing red rule for ${w}`);
  }
});

test("standards: cnsa2 Category 5 parameter sets are defined", () => {
  const file = JSON.parse(readFileSync(join(dataDir, "status-cnsa2.json"), "utf8"));
  assert.deepEqual(file.category5.parameterSets, [
    "ML-KEM-1024",
    "ML-DSA-87",
    "LMS (256-bit hash)",
    "XMSS (256-bit hash)",
  ]);
  assert.ok(file.category5.citation.document.length > 0);
});

test("scoring: exposure-zero cap constant is read and documented (task 2.4)", () => {
  const data = loadStandards();
  const cap = data.scoring.scoreCapWhenExposureZero;
  // Documented value: 40. Change here only with a rationale update in
  // data/standards/scoring.json.
  assert.equal(cap.constant, 40);
  assert.ok(cap.rationale.length > 50, "cap must carry a written rationale");
  assert.ok(
    cap.constant < data.scoring.highReadinessThreshold,
    "cap must sit below the high-readiness threshold",
  );
  assert.equal(data.scoring.highReadinessThreshold, 60);
  assert.equal(data.scoring.weights.exposure, 1);
  assert.equal(data.scoring.weights.strength, 1);
  assert.equal(data.scoring.weights.agility, 1);
});

test("release gate: unverified edition blocks release (planted data)", () => {
  const dir = mkdtempSync(join(tmpdir(), "pqcgrade-standards-"));
  cpSync(dataDir, dir, { recursive: true });
  // Plant an unverified edition on top of the real data.
  const editionsPath = join(dir, "editions.json");
  const editions = JSON.parse(readFileSync(editionsPath, "utf8"));
  editions.editions.push({
    id: "planted-source",
    title: "Planted source",
    edition: "1999",
    verification: "unverified",
    retrieved: "2026-12-15",
  });
  writeFileSync(editionsPath, JSON.stringify(editions, null, 2));

  const data = loadStandardsFrom(dir);
  const unverified = unverifiedEditions(data);
  assert.equal(unverified.length, 2, "cnsa-2-0 (real) and planted-source must both block");
  assert.ok(unverified.some((p) => p.id === "planted-source"));
});

test("release gate: real data currently blocks on the CNSA 2.0 pin", () => {
  // Honest state as of 2026-12-15: the CNSA 2.0 advisory could not be
  // retrieved, so its pin is unverified and the release gate fails. This
  // test documents that state; it must be updated (and the gate unblocked)
  // once the advisory is pinned — see task 2.3.
  const data = loadStandards();
  const unverified = unverifiedEditions(data);
  assert.ok(
    unverified.some((p) => p.id === "cnsa-2-0"),
    "expected the CNSA 2.0 pin to be unverified until verified against the advisory",
  );
});