// SPDX-License-Identifier: Apache-2.0
// The full release gate (task 8.4). Runs every release check in order and
// fails on the first problem:
//
//   1. test suite        — schema validation, determinism, citation checks,
//                          fixture-gate and engine behavior tests
//   2. brand grep        — no upstream product name outside NOTICE/ledger
//   3. standards data    — every row cited; no pinned edition unverified
//   4. fixture gate      — every enabled language's fixtures pass
//   5. package contents  — npm pack lists only intended files
//
// Usage: node scripts/release-gate.mjs

import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));

const CHECKS = [
  { name: "test suite (schema, determinism, citations, fixtures)", pre: "build:test", cmd: process.execPath, args: [join(repoRoot, "scripts", "run-tests.mjs"), "dist-test/test"] },
  { name: "brand grep + tarball parity", cmd: process.execPath, args: [join(repoRoot, "..", "..", "scripts", "release-check.mjs")] },
  { name: "standards data (cited rows, edition pins)", pre: "build", cmd: process.execPath, args: [join(repoRoot, "scripts", "verify-standards.mjs")] },
  { name: "fixture gate", pre: "build", cmd: process.execPath, args: [join(repoRoot, "scripts", "run-fixture-gate.mjs"), "--check-only"] },
  { name: "package contents (npm pack --dry-run)", cmd: "npm", args: ["pack", "--dry-run"] },
];

function runPre(scriptName) {
  const res = spawnSync("npm", ["run", "--silent", scriptName], {
    cwd: repoRoot,
    stdio: "inherit",
  });
  return res.status ?? 1;
}

let failed = 0;
for (const check of CHECKS) {
  console.log(`\n=== release gate: ${check.name} ===`);
  if (check.pre) {
    const preStatus = runPre(check.pre);
    if (preStatus !== 0) {
      console.error(`release gate: FAILED (${check.name}): prerequisite build failed`);
      failed += 1;
      break;
    }
  }
  const res = spawnSync(check.cmd, check.args, { cwd: repoRoot, stdio: "inherit" });
  if ((res.status ?? 1) !== 0) {
    console.error(`release gate: FAILED (${check.name})`);
    failed += 1;
    break;
  }
  console.log(`release gate: PASSED (${check.name})`);
}

if (failed > 0) {
  console.error("\nrelease gate: BLOCKED — do not publish.");
  process.exit(1);
}
console.log("\nrelease gate: all checks passed.");