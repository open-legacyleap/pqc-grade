// SPDX-License-Identifier: Apache-2.0
// Builds lib/generated/standards.ts from the committed CLI standards data
// (change expand-site-reference-and-samples, design D1/D3). Build tooling:
// filesystem access is allowed here; the served graph never sees this
// module.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { buildStandardsData, buildStandardsManifestSource } from "./reference-lib.mjs";

const siteRoot = fileURLToPath(new URL("..", import.meta.url));
const repoRoot = join(siteRoot, "..", "..");
const standardsDir = join(repoRoot, "apps", "cli", "data", "standards");
const snapshotPath = join(repoRoot, "apps", "cli", "data", "pqc-snapshot.json");
const outPath = join(siteRoot, "lib", "generated", "standards.ts");

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

const data = buildStandardsData({
  editions: readJson(join(standardsDir, "editions.json")),
  statusNist: readJson(join(standardsDir, "status-nist.json")),
  statusCnsa2: readJson(join(standardsDir, "status-cnsa2.json")),
  strengthRules: readJson(join(standardsDir, "strength-rules.json")),
  scoring: readJson(join(standardsDir, "scoring.json")),
  snapshot: readJson(snapshotPath),
  snapshotStaleDays: 180,
});

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, buildStandardsManifestSource(data));
console.log(
  `build-standards-manifest: wrote ${data.editions.length} edition(s), ${data.profiles.nist.rows.length}/${data.profiles.cnsa2.rows.length} status row(s), ${data.strengthRules.length} strength rule(s) to lib/generated/standards.ts`,
);
