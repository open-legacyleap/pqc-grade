// SPDX-License-Identifier: Apache-2.0
// Task 3.4: coverage accounting — scanned of total, skipped reasons,
// scope-limited, uncovered languages, not-examined list, and the
// budget-exhaustion case.

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { walkTree } from "../src/lib/walk.js";
import { buildCoverage } from "../src/lib/coverage.js";
import { isNonCandidatePath } from "../src/lib/languages.js";

const ENABLED = new Set(["java", "js", "py", "go"]);

function fixture(files: Record<string, string | Buffer>): string {
  const dir = mkdtempSync(join(tmpdir(), "pqcgrade-cov-"));
  for (const [rel, content] of Object.entries(files)) {
    mkdirSync(join(dir, rel, ".."), { recursive: true });
    writeFileSync(join(dir, rel), content);
  }
  return dir;
}

/** Scan-candidate predicate: non-code files (docs, binaries, lockfiles) are never candidates. */
const scanCandidate = (path: string): boolean => !isNonCandidatePath(path);

test("coverage: scanned of total, skip reasons aggregated, not-examined always present", () => {
  const dir = fixture({
    "src/app.ts": "export const a = 1;\n",
    "src/util.py": "print('u')\n",
    "docs/readme.md": "# hi\n",
    "img.png": Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01]),
  });
  try {
    const walk = walkTree(dir, { isCandidate: scanCandidate });
    const coverage = buildCoverage({
      files: walk.files,
      allFiles: walk.allFiles,
      skipped: walk.skipped,
      totalCandidates: walk.totalCandidates,
      enabledLanguages: ENABLED,
    });
    assert.equal(coverage.filesScanned, 2);
    assert.equal(coverage.filesTotal, 2, "docs and binaries are not candidates");
    assert.equal(coverage.skipped.length, 0, "non-candidates are not skips");
    assert.ok(coverage.notExamined.length > 0, "not-examined list is always present");
    assert.ok(coverage.notExamined.includes("runtime TLS negotiation"));
    assert.equal(coverage.scopeLimited, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("coverage: uncovered languages are listed with counts; enabled ones are not", () => {
  const dir = fixture({
    "src/app.ts": "export const a = 1;\n",
    "native/engine.cpp": "int main() { return 0; }\n",
    "native/engine.hpp": "int main();\n",
    "legacy/old.c": "int x;\n",
    "vendor/lib/third.cpp": "int y;\n",
  });
  try {
    const walk = walkTree(dir);
    const coverage = buildCoverage({
      files: walk.files,
      allFiles: walk.allFiles,
      skipped: walk.skipped,
      totalCandidates: walk.totalCandidates,
      enabledLanguages: ENABLED,
    });
    const byLang = Object.fromEntries(
      coverage.uncoveredLanguages.map((u) => [u.language, u.fileCount]),
    );
    assert.equal(byLang.cpp, 2, "two cpp files outside vendored paths");
    assert.equal(byLang.c, 1);
    assert.equal(byLang.js, undefined, "js is enabled and must not appear");
    // The vendored cpp file is excluded from the language profile.
    assert.ok(
      walk.files.some((f) => f.path === "vendor/lib/third.cpp"),
      "vendored file is still scanned (and discounted later)",
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("coverage: budget exhaustion on a core file marks the scan scope-limited", () => {
  const dir = fixture({
    "src/auth/login.ts": "export const x = 1;\n",
    "src/report/page.ts": "export const y = 2;\n",
    "test/thing.test.ts": "export const z = 3;\n",
  });
  try {
    // A budget that fits exactly one small file.
    const walk = walkTree(dir, { maxTotalBytes: 25 });
    const coverage = buildCoverage({
      files: walk.files,
      allFiles: walk.allFiles,
      skipped: walk.skipped,
      totalCandidates: walk.totalCandidates,
      enabledLanguages: ENABLED,
    });
    assert.equal(walk.budgetExhausted, true);
    assert.equal(coverage.scopeLimited, true, "an unread core/non-core file limits scope");
    assert.ok(coverage.unreadCandidates >= 1, "unread candidates must be stated");
    assert.ok(
      coverage.skipped.some((s) => s.reason === "budget"),
      "budget skips must be reported",
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("coverage: a budget hit on a discounted-only path does not limit scope", () => {
  const dir = fixture({
    "tests/a.test.ts": "export const a = 1;\n",
    "tests/b.test.ts": "export const b = 2;\n",
    "tests/c.test.ts": "export const c = 3;\n",
  });
  try {
    const walk = walkTree(dir, { maxTotalBytes: 25 });
    const coverage = buildCoverage({
      files: walk.files,
      allFiles: walk.allFiles,
      skipped: walk.skipped,
      totalCandidates: walk.totalCandidates,
      enabledLanguages: ENABLED,
    });
    assert.equal(walk.budgetExhausted, true);
    assert.equal(coverage.scopeLimited, false, "discounted-only gaps do not limit scope");
    assert.ok(coverage.unreadCandidates >= 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("coverage: size-cap and read-error gaps limit scope on core paths", () => {
  const dir = fixture({ "src/auth/big.ts": "x".repeat(200) });
  try {
    const walk = walkTree(dir, { maxFileBytes: 10 });
    const coverage = buildCoverage({
      files: walk.files,
      allFiles: walk.allFiles,
      skipped: walk.skipped,
      totalCandidates: walk.totalCandidates,
      enabledLanguages: ENABLED,
    });
    assert.equal(coverage.scopeLimited, true);
    assert.ok(coverage.skipped.some((s) => s.reason === "size-cap"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});