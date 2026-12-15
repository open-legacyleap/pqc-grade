// SPDX-License-Identifier: Apache-2.0
// Task 3.5: a scan must not spawn processes or make network calls. This test
// blocks every spawn and network entry point for the duration of a walk and
// asserts the walk completes using file reads only.

import { test } from "node:test";
import assert from "node:assert/strict";
import cp from "node:child_process";
import net from "node:net";
import http from "node:http";
import https from "node:https";
import dns from "node:dns";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { walkTree } from "../src/lib/walk.js";

type Fn = (...args: unknown[]) => unknown;

function blockAll(sideEffect: string): () => void {
  const originals: Array<[object, string, unknown]> = [];
  function block(obj: object, name: string): void {
    const value = (obj as Record<string, unknown>)[name];
    originals.push([obj, name, value]);
    (obj as Record<string, unknown>)[name] = () => {
      throw new Error(`blocked side effect during scan: ${sideEffect} (${name})`);
    };
  }
  // Process spawn.
  for (const name of ["spawn", "spawnSync", "exec", "execSync", "execFile", "execFileSync", "fork"]) {
    block(cp, name);
  }
  // Raw sockets and DNS.
  for (const name of ["connect", "createConnection", "Socket"]) {
    block(net, name);
  }
  block(dns, "lookup");
  block(dns, "resolve");
  // HTTP clients.
  for (const name of ["request", "get"]) {
    block(http, name);
    block(https, name);
  }
  return () => {
    for (const [obj, name, value] of originals) {
      (obj as Record<string, unknown>)[name] = value;
    }
  };
}

test("scan primitives: no process spawn and no network call during a walk", () => {
  const dir = mkdtempSync(join(tmpdir(), "pqcgrade-noio-"));
  const restore = blockAll("walk");
  try {
    mkdirSync(join(dir, "src"), { recursive: true });
    writeFileSync(join(dir, "src", "auth.ts"), "import crypto from 'crypto';\n");
    writeFileSync(join(dir, "package.json"), '{"name":"app","dependencies":{}}');
    writeFileSync(join(dir, "Makefile"), "all:\n\techo never-run\n");

    const result = walkTree(dir);
    assert.equal(result.files.length, 3);
    assert.equal(result.budgetExhausted, false);
    // If any blocked function had been called, walkTree would have thrown.
  } finally {
    restore();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("blocked network proves the test harness actually blocks", () => {
  // Sanity: with the same patches in place, an actual network attempt throws.
  const restore = blockAll("sanity");
  try {
    assert.throws(() => (http.request as Fn)("http://example.invalid"), /blocked side effect/);
    assert.throws(() => (cp.spawnSync as Fn)("echo", ["hi"]), /blocked side effect/);
  } finally {
    restore();
  }
});