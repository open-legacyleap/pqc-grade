// SPDX-License-Identifier: Apache-2.0
// Seals a sample (change pqcgrade-web-site, design D5): runs the shipped
// scanner over a target and writes the report.json envelope to
// apps/site/samples/<name>.json, committed to the repository. Build
// tooling: runs the CLI as a subprocess and validates with ajv — none of
// this is in the served graph.
//
// Usage:
//   node scripts/seal-sample.mjs <targetPath> <name> [--profile nist|cnsa2]
//
// targetPath is the path of the repository/target to scan; name is the
// lowercase kebab-case sample slug (without the .json extension); --profile
// optionally selects the evaluation profile (default: the CLI's nist).

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Ajv } from "ajv";

const siteRoot = fileURLToPath(new URL("..", import.meta.url));
const repoRoot = join(siteRoot, "..", "..");
const cliDir = join(repoRoot, "apps", "cli");
const cliBin = join(cliDir, "dist", "cli.js");
const PROFILES = ["nist", "cnsa2"];

function fail(message) {
  console.error(`seal-sample: ${message}`);
  process.exit(1);
}

const args = process.argv.slice(2);
let target;
let name;
let profile;
for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === "--profile") {
    profile = args[i + 1];
    if (!profile) fail("--profile requires a value (nist or cnsa2)");
    i += 1;
  } else if (arg.startsWith("--profile=")) {
    profile = arg.slice("--profile=".length);
  } else if (arg.startsWith("-")) {
    fail(`unknown option "${arg}"`);
  } else if (target === undefined) {
    target = arg;
  } else if (name === undefined) {
    name = arg;
  } else {
    fail(`unexpected argument "${arg}"`);
  }
}

if (!target || !name) {
  fail("usage: node scripts/seal-sample.mjs <targetPath> <name> [--profile nist|cnsa2]");
}

if (!/^[a-z0-9-]+$/.test(name)) {
  fail(`name must be lowercase kebab-case, got "${name}"`);
}

if (profile !== undefined && !PROFILES.includes(profile)) {
  fail(`unknown profile "${profile}" (valid: ${PROFILES.join(", ")})`);
}

if (!existsSync(cliBin)) {
  console.log("seal-sample: building the CLI first...");
  execFileSync("npm", ["run", "build"], { cwd: cliDir, stdio: "inherit" });
}

const outDir = join(siteRoot, ".seal-tmp");
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const scanArgs = [cliBin, "scan", target, "--out-dir", outDir, "--quiet"];
if (profile) scanArgs.push("--profile", profile);
console.log(
  `seal-sample: scanning ${target}${profile ? ` with profile ${profile}` : ""} ...`,
);
execFileSync(process.execPath, scanArgs, {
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
