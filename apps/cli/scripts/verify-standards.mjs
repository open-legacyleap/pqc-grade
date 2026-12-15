// SPDX-License-Identifier: Apache-2.0
// Release gate (task 2.5): fails when any pinned standards edition is marked
// unverified. Part of the full release gate wired in task 8.4.
//
// Usage:
//   node scripts/verify-standards.mjs [--data-dir <dir>]
//
// --data-dir exists so tests can plant synthetic data (e.g. an unverified
// edition) without touching the shipped files.

import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));

const dataDirFlagIndex = process.argv.indexOf("--data-dir");
const dataDir =
  dataDirFlagIndex !== -1 && process.argv[dataDirFlagIndex + 1] !== undefined
    ? resolve(repoRoot, process.argv[dataDirFlagIndex + 1])
    : join(repoRoot, "data", "standards");

const loaderPath = join(repoRoot, "dist", "lib", "standards.js");
if (!existsSync(loaderPath)) {
  console.error("verify-standards: dist not built. Run `npm run build` first.");
  process.exit(3);
}

const { loadStandardsFrom, unverifiedEditions, standardsProblems } = await import(
  `file://${loaderPath}`
);

let data;
try {
  data = loadStandardsFrom(dataDir);
} catch (err) {
  console.error(`verify-standards: standards data invalid: ${err.message}`);
  process.exit(1);
}

const problems = standardsProblems(data);
if (problems.length > 0) {
  console.error("verify-standards: citation validation failed:");
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}

const unverified = unverifiedEditions(data);
if (unverified.length > 0) {
  console.error(
    `verify-standards: RELEASE BLOCKED — ${unverified.length} pinned edition(s) marked unverified:`,
  );
  for (const pin of unverified) {
    console.error(`  - ${pin.id}: ${pin.title} (edition '${pin.edition}')`);
    if (pin.note) console.error(`    note: ${pin.note}`);
  }
  process.exit(1);
}

console.log(
  `verify-standards: OK — ${data.editions.length} editions pinned and verified, all rows cited.`,
);