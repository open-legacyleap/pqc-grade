// SPDX-License-Identifier: Apache-2.0
// Build/release tool: runs the per-language fixture gate and records the
// decision in data/language-gates.json. Scans read the recorded decision so
// they stay offline and deterministic (task 4.8/4.9).
//
// Usage: node scripts/run-fixture-gate.mjs [--check-only]
//   --check-only  run the gate and exit non-zero on failure without writing.

import { writeFileSync } from "node:fs";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const loaderPath = join(repoRoot, "dist", "lib", "fixture-gate.js");
if (!existsSync(loaderPath)) {
  console.error("run-fixture-gate: dist not built. Run `npm run build` first.");
  process.exit(3);
}

const { runAllGates } = await import(`file://${loaderPath}`);

const checkOnly = process.argv.includes("--check-only");
const results = runAllGates();

let failed = 0;
for (const result of results) {
  const mark = result.passed ? "PASS" : "FAIL";
  console.log(`${mark} ${result.language}: ${result.details}`);
  if (!result.passed) failed += 1;
}

if (checkOnly) {
  process.exit(failed > 0 ? 1 : 0);
}

const decision = {
  version: "pqcgrade-language-gates-1",
  checkedAt: results[0]?.checkedAt ?? new Date().toISOString().slice(0, 10),
  fixtureCorpus: "test/fixtures/crypto (ported upstream fixtures; key fixtures regenerated)",
  languages: Object.fromEntries(
    results.map((r) => [r.language, { passed: r.passed, details: r.details }]),
  ),
};

writeFileSync(join(repoRoot, "data", "language-gates.json"), `${JSON.stringify(decision, null, 2)}\n`);
console.log(`run-fixture-gate: decision written to data/language-gates.json (${results.length - failed}/${results.length} languages enabled)`);
process.exit(failed > 0 ? 1 : 0);