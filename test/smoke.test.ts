// SPDX-License-Identifier: Apache-2.0
// Placeholder suite so `npm test` exercises the runner before real tests exist.

import { test } from "node:test";
import assert from "node:assert/strict";

import { VERSION } from "../src/version.js";

test("skeleton: version is reported", () => {
  assert.match(VERSION, /^\d+\.\d+\.\d+/);
});