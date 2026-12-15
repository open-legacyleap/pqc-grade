// SPDX-License-Identifier: Apache-2.0
// Test runner: discovers compiled test files and passes them explicitly to
// `node --test`. Explicit paths keep this working on Node 20 through current,
// where directory/glob argument handling differs.

import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const root = process.argv[2] ?? "dist-test/test";

function collect(dir) {
  const out = [];
  for (const entry of readdirSync(dir).sort()) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...collect(full));
    } else if (/\.test\.(js|mjs|cjs)$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

const files = collect(root);
if (files.length === 0) {
  console.error(`run-tests: no test files found under ${root}`);
  process.exit(1);
}

const result = spawnSync(process.execPath, ["--test", ...files], { stdio: "inherit" });
process.exit(result.status ?? 1);