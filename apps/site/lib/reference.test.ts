// SPDX-License-Identifier: Apache-2.0
// @vitest-environment node
// Holds the reference manifests in sync with the committed CLI data
// (change expand-site-reference-and-samples, design D1/D2/D3).

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, test } from "vitest";

import { RULES_DATA } from "./generated/rules";
import { STANDARDS_DATA } from "./generated/standards";
import { buildRulesData, buildStandardsData } from "../scripts/reference-lib.mjs";

const siteRoot = fileURLToPath(new URL("..", import.meta.url));
const repoRoot = join(siteRoot, "..", "..");
const cliData = join(repoRoot, "apps", "cli", "data");
const readJson = (path: string) => JSON.parse(readFileSync(path, "utf8"));

const ruleDir = join(cliData, "rules");
const ruleFiles = readdirSync(ruleDir)
  .filter((name) => name.endsWith(".json"))
  .filter(
    (name) => !["engine.json", "languages.json", "inventory.json"].includes(name),
  )
  .sort()
  .map((name) => readJson(join(ruleDir, name)));

describe("generated rules manifest", () => {
  test("matches the committed CLI rule data", () => {
    const expected = buildRulesData({
      configFiles: ruleFiles,
      inventory: readJson(join(ruleDir, "inventory.json")),
      engine: readJson(join(ruleDir, "engine.json")),
      languages: readJson(join(ruleDir, "languages.json")),
      gates: readJson(join(cliData, "language-gates.json")),
    });
    expect(RULES_DATA).toEqual(expected);
  });

  test("every rule row carries a non-empty citation", () => {
    for (const rule of RULES_DATA.rules) {
      expect(rule.citation.document.length).toBeGreaterThan(0);
      expect(rule.citation.edition.length).toBeGreaterThan(0);
    }
    for (const rule of RULES_DATA.inventoryRules) {
      expect(rule.citation.document.length).toBeGreaterThan(0);
    }
  });

  test("generated source carries no raw regex pattern sources", () => {
    const source = readFileSync(
      join(siteRoot, "lib", "generated", "rules.ts"),
      "utf8",
    );
    for (const file of ruleFiles) {
      for (const rule of file.rules ?? []) {
        if (rule.pattern?.source) {
          expect(source).not.toContain(rule.pattern.source);
        }
      }
    }
  });
});

describe("generated standards manifest", () => {
  const standardsDir = join(cliData, "standards");
  const build = (editionsOverride?: unknown) =>
    buildStandardsData({
      editions: editionsOverride ?? readJson(join(standardsDir, "editions.json")),
      statusNist: readJson(join(standardsDir, "status-nist.json")),
      statusCnsa2: readJson(join(standardsDir, "status-cnsa2.json")),
      strengthRules: readJson(join(standardsDir, "strength-rules.json")),
      scoring: readJson(join(standardsDir, "scoring.json")),
      snapshot: readJson(join(cliData, "pqc-snapshot.json")),
      snapshotStaleDays: 180,
    });

  test("matches the committed CLI standards data", () => {
    expect(STANDARDS_DATA).toEqual(build());
  });

  test("every edition, status row, and strength rule has citation fields", () => {
    for (const edition of STANDARDS_DATA.editions) {
      expect(edition.retrieved.length).toBeGreaterThan(0);
      expect(edition.verification).toMatch(/verified|unverified/);
    }
    for (const profile of [STANDARDS_DATA.profiles.nist, STANDARDS_DATA.profiles.cnsa2]) {
      for (const row of profile.rows) {
        expect(row.citation.document.length).toBeGreaterThan(0);
      }
    }
    for (const rule of STANDARDS_DATA.strengthRules) {
      expect(rule.citation.document.length).toBeGreaterThan(0);
    }
  });

  test("committed standards data has no unverified pin", () => {
    const unverified = STANDARDS_DATA.editions.filter(
      (e) => e.verification !== "verified",
    );
    expect(unverified).toEqual([]);
  });

  test("carries a planted unverified pin into the manifest", () => {
    const editions = readJson(join(standardsDir, "editions.json"));
    const planted = {
      ...editions,
      editions: [
        ...editions.editions,
        {
          id: "planted-source",
          title: "Planted source",
          edition: "1999",
          verification: "unverified",
          retrieved: "2026-12-15",
          url: "https://example.invalid/planted",
        },
      ],
    };
    const built = build(planted);
    const unverified = built.editions.filter(
      (e: { verification: string }) => e.verification === "unverified",
    );
    expect(unverified.map((e: { id: string }) => e.id)).toEqual(["planted-source"]);
  });
});
