// SPDX-License-Identifier: Apache-2.0
// Builds lib/generated/rules.ts from the committed CLI rule data
// (change expand-site-reference-and-samples, design D1/D2). Build
// tooling: filesystem access is allowed here; the served graph never
// sees this module.

import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { buildRulesData, buildRulesManifestSource } from "./reference-lib.mjs";

const siteRoot = fileURLToPath(new URL("..", import.meta.url));
const repoRoot = join(siteRoot, "..", "..");
const rulesDir = join(repoRoot, "apps", "cli", "data", "rules");
const outPath = join(siteRoot, "lib", "generated", "rules.ts");

const ruleFiles = readdirSync(rulesDir)
  .filter((name) => name.endsWith(".json"))
  .filter((name) => !["engine.json", "languages.json", "inventory.json"].includes(name))
  .sort()
  .map((name) => JSON.parse(readFileSync(join(rulesDir, name), "utf8")));

const inventory = JSON.parse(readFileSync(join(rulesDir, "inventory.json"), "utf8"));
const engine = JSON.parse(readFileSync(join(rulesDir, "engine.json"), "utf8"));
const languages = JSON.parse(readFileSync(join(rulesDir, "languages.json"), "utf8"));
const gates = JSON.parse(
  readFileSync(join(repoRoot, "apps", "cli", "data", "language-gates.json"), "utf8"),
);

const data = buildRulesData({
  configFiles: ruleFiles,
  inventory,
  engine,
  languages,
  gates,
});

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, buildRulesManifestSource(data));
console.log(
  `build-rules-manifest: wrote ${data.rules.length} rule(s) and ${data.inventoryRules.length} inventory rule(s) to lib/generated/rules.ts`,
);
