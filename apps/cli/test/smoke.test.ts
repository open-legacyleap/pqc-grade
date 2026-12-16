// SPDX-License-Identifier: Apache-2.0
// Smoke checks on the version the CLI reports.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { VERSION } from "../src/version.js";
import { rootPath } from "../src/lib/pkg-root.js";

test("skeleton: version is reported", () => {
  assert.match(VERSION, /^\d+\.\d+\.\d+/);
});

test("reported version matches the published package version", () => {
  // VERSION is a literal in src/version.ts, while npm publishes the version in
  // package.json. They have to agree, or a release ships with a CLI that
  // reports a version nobody can install.
  const pkg = JSON.parse(readFileSync(rootPath("package.json"), "utf8")) as {
    version: string;
  };
  assert.equal(VERSION, pkg.version);
});
