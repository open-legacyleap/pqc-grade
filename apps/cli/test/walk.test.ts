// SPDX-License-Identifier: Apache-2.0
// Task 3.1: tree walk — ignore rules, size and budget caps, binary detection,
// deterministic ordering. Task 3.2: symlinks that escape the root are refused
// and recorded; in-root links are followed safely.

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  symlinkSync,
  chmodSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { walkTree } from "../src/lib/walk.js";

function makeFixture(): string {
  const dir = mkdtempSync(join(tmpdir(), "pqcgrade-walk-"));
  mkdirSync(join(dir, "src"), { recursive: true });
  mkdirSync(join(dir, "src", "deep"), { recursive: true });
  writeFileSync(join(dir, "src", "b.ts"), "export const b = 1;\n");
  writeFileSync(join(dir, "src", "a.ts"), "export const a = 2;\n");
  writeFileSync(join(dir, "src", "deep", "c.py"), "print('c')\n");
  writeFileSync(join(dir, "root.txt"), "root\n");
  return dir;
}

test("walk: deterministic ordering — identical trees produce identical results", () => {
  const dir = makeFixture();
  try {
    const first = walkTree(dir);
    const second = walkTree(dir);
    assert.deepEqual(first, second);
    const paths = first.files.map((f) => f.path);
    assert.deepEqual(paths, [...paths].sort(), "files must be sorted by path");
    assert.deepEqual(paths, ["root.txt", "src/a.ts", "src/b.ts", "src/deep/c.py"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("walk: ignore rules exclude node_modules and .git from candidates", () => {
  const dir = makeFixture();
  try {
    mkdirSync(join(dir, "node_modules", "pkg"), { recursive: true });
    writeFileSync(join(dir, "node_modules", "pkg", "index.js"), "module.exports = {};\n");
    mkdirSync(join(dir, ".git"), { recursive: true });
    writeFileSync(join(dir, ".git", "config"), "[core]\n");
    const result = walkTree(dir);
    assert.equal(result.files.some((f) => f.path.includes("node_modules")), false);
    assert.equal(result.files.some((f) => f.path.includes(".git")), false);
    assert.equal(
      result.skipped.some((s) => s.path.includes("node_modules")),
      false,
      "ignored files are not candidates and must not appear as skips",
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("walk: per-file size cap skips large files", () => {
  const dir = makeFixture();
  try {
    writeFileSync(join(dir, "small.txt"), "12345");
    writeFileSync(join(dir, "large.txt"), "x".repeat(100));
    const result = walkTree(dir, { maxFileBytes: 50 });
    assert.ok(result.files.some((f) => f.path === "small.txt"));
    assert.equal(result.files.some((f) => f.path === "large.txt"), false);
    assert.ok(result.skipped.some((s) => s.path === "large.txt" && s.reason === "size-cap"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("walk: total byte budget exhaustion is recorded", () => {
  const dir = makeFixture();
  try {
    writeFileSync(join(dir, "one.txt"), "a".repeat(15));
    writeFileSync(join(dir, "two.txt"), "b".repeat(15));
    writeFileSync(join(dir, "three.txt"), "c".repeat(15));
    const result = walkTree(dir, { maxTotalBytes: 30 });
    assert.equal(result.files.length, 2, "first two files fit the budget");
    assert.equal(result.budgetExhausted, true);
    assert.ok(
      result.skipped.some((s) => s.path === "three.txt" && s.reason === "budget"),
      "third file must be skipped with reason budget",
    );
    assert.ok(result.bytesUsed <= 30);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("walk: binary files are detected from content and skipped", () => {
  const dir = makeFixture();
  try {
    writeFileSync(join(dir, "image.png"), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01]));
    const result = walkTree(dir);
    assert.equal(result.files.some((f) => f.path === "image.png"), false);
    assert.ok(result.skipped.some((s) => s.path === "image.png" && s.reason === "binary"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("walk: symlink escaping the root is refused and recorded (task 3.2)", () => {
  const base = mkdtempSync(join(tmpdir(), "pqcgrade-walk-"));
  const root = join(base, "root");
  const outside = join(base, "outside");
  try {
    mkdirSync(root, { recursive: true });
    mkdirSync(outside, { recursive: true });
    writeFileSync(join(outside, "secret.txt"), "top secret\n");
    symlinkSync(join(outside, "secret.txt"), join(root, "escaping.txt"));
    mkdirSync(join(outside, "dir"));
    writeFileSync(join(outside, "dir", "nested.txt"), "nested\n");
    symlinkSync(join(outside, "dir"), join(root, "escaping-dir"));

    const result = walkTree(root);
    assert.equal(result.files.length, 0, "nothing outside the root may be read");
    const escapeSkips = result.skipped.filter((s) => s.reason === "symlink-outside-root");
    assert.equal(escapeSkips.length, 2);
    assert.ok(escapeSkips.some((s) => s.path === "escaping.txt"));
    assert.ok(escapeSkips.some((s) => s.path === "escaping-dir"));
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test("walk: in-root symlinks are followed and cycles are handled", () => {
  const dir = makeFixture();
  try {
    symlinkSync("a.ts", join(dir, "src", "link-to-a.ts"));
    symlinkSync(".", join(dir, "src", "self-cycle"));
    const result = walkTree(dir);
    // The in-root link is listed under its own path and read as data.
    assert.ok(result.files.some((f) => f.path === "src/link-to-a.ts"));
    // a.ts is still listed exactly once; the cycle does not duplicate it.
    assert.equal(result.files.filter((f) => f.path === "src/a.ts").length, 1);
    // The walk terminates and does not list paths through the cycle link.
    assert.equal(result.files.some((f) => f.path.includes("self-cycle")), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("walk: unreadable files are recorded as read-error skips", (t) => {
  if (typeof process.getuid === "function" && process.getuid() === 0) {
    t.skip("running as root; chmod 000 does not block reads");
    return;
  }
  const dir = makeFixture();
  try {
    const locked = join(dir, "locked.txt");
    writeFileSync(locked, "secret\n");
    chmodSync(locked, 0o000);
    const result = walkTree(dir);
    assert.equal(result.files.some((f) => f.path === "locked.txt"), false);
    assert.ok(result.skipped.some((s) => s.path === "locked.txt" && s.reason === "read-error"));
  } finally {
    chmodSync(join(dir, "locked.txt"), 0o644);
    rmSync(dir, { recursive: true, force: true });
  }
});

test("walk: executable build scripts are data, never executed", () => {
  const dir = makeFixture();
  try {
    writeFileSync(
      join(dir, "Makefile"),
      "all:\n\techo 'THIS MUST NEVER RUN' > /tmp/pqcgrade-walk-executed\n",
    );
    writeFileSync(
      join(dir, "package.json"),
      JSON.stringify({ name: "x", scripts: { postinstall: "echo pwned" } }),
    );
    const result = walkTree(dir);
    assert.ok(result.files.some((f) => f.path === "Makefile"));
    assert.ok(result.files.some((f) => f.path === "package.json"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});