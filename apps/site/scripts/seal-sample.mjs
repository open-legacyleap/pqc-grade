// SPDX-License-Identifier: Apache-2.0
// Seals a sample (change pqcgrade-web-site, design D5): runs the shipped
// scanner over a target and writes the report.json envelope to
// apps/site/samples/<name>.json, committed to the repository. Build
// tooling: runs the CLI as a subprocess and validates with ajv — none of
// this is in the served graph.
//
// Usage: node scripts/seal-sample.mjs [targetPath] [name]
// Defaults: the bundled fixture corpus, name "bundled-fixtures".

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Ajv } from "ajv";

const siteRoot = fileURLToPath(new URL("..", import.meta.url));
const repoRoot = join(siteRoot, "..", "..");
const cliDir = join(repoRoot, "apps", "cli");
const cliBin = join(cliDir, "dist", "cli.js");

const target = process.argv[2] ?? join(cliDir, "test", "fixtures", "scan-target");
const name = process.argv[3] ?? "bundled-fixtures";

if (!/^[a-z0-9-]+$/.test(name)) {
  console.error(`seal-sample: name must be lowercase kebab-case, got "${name}"`);
  process.exit(1);
}

if (!existsSync(cliBin)) {
  console.log("seal-sample: building the CLI first...");
  execFileSync("npm", ["run", "build"], { cwd: cliDir, stdio: "inherit" });
}

const outDir = join(siteRoot, ".seal-tmp");
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

console.log(`seal-sample: scanning ${target} ...`);
execFileSync(process.execPath, [cliBin, "scan", target, "--out-dir", outDir, "--quiet"], {
  stdio: "inherit",
});

const reportPath = join(outDir, "report.json");
const report = readFileSync(reportPath, "utf8");

// Validate against the result schema before committing.
const schema = JSON.parse(readFileSync(join(cliDir, "schemas", "result.schema.json"), "utf8"));
const ajv = new Ajv({ allErrors: true, strict: false });
const validate = ajv.compile(schema);
if (!validate(JSON.parse(report))) {
  console.error("seal-sample: the scan result does not validate against the result schema:");
  for (const err of validate.errors ?? []) {
    console.error(`  ${err.instancePath || "/"} ${err.message}`);
  }
  process.exit(1);
}

mkdirSync(join(siteRoot, "samples"), { recursive: true });
const dest = join(siteRoot, "samples", `${name}.json`);
writeFileSync(dest, report.endsWith("\n") ? report : `${report}\n`);
rmSync(outDir, { recursive: true, force: true });

console.log(`seal-sample: sealed "${name}" -> apps/site/samples/${name}.json (commit it)`);
