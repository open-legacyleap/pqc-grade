// SPDX-License-Identifier: Apache-2.0
// Task 3.3: ported path-classifier tests. The cases come from the upstream
// reference's crypto rule test suite (describe '4.2 path classification') and
// are the behavioral spec for src/lib/pathclass.ts.

import { test } from "node:test";
import assert from "node:assert/strict";

import { classifyPath, readPriority, DISCOUNTED } from "../src/lib/pathclass.js";

const CASES: Array<[string, ReturnType<typeof classifyPath>]> = [
  ["src/auth/jwt.ts", "core"],
  ["src/main/java/com/acme/billing/InvoiceSigner.java", "core"],
  ["app/services/TokenService.cs", "core"],
  ["src/report/render.ts", "non-core"],
  ["scripts/build.sh", "non-core"],
  ["test/crypto.test.ts", "test"],
  ["src/auth/jwt.test.ts", "test"],
  ["internal/auth/sign_test.go", "test"],
  ["src/test/java/com/acme/AuthTest.java", "test"],
  ["Acme.Auth.Tests/TokenTests.cs", "test"],
  ["tests/fixtures/keys/server.pem", "fixture"],
  ["testdata/rsa.pem", "fixture"],
  ["vendor/github.com/x/crypto/rsa.go", "vendored"],
  ["third_party/openssl/ssl.c", "vendored"],
  ["examples/tls/server.go", "example"],
  ["docs/snippets/auth.py", "example"],
  ["lib/insecurity.ts", "core"],
  ["app/controllers/api/v1/users_controller.rb", "core"],
  ["agessh/encrypted_keys.go", "core"],
  ["lib/obscurity.ts", "non-core"],
  ["src/appsecurity/util.ts", "core"],
  ["src/weakpassword.go", "core"],
  ["src/author.ts", "non-core"],
];

for (const [path, expected] of CASES) {
  test(`classifyPath("${path}") → ${expected}`, () => {
    assert.equal(classifyPath(path), expected);
  });
}

test("classifyPath is pure and order-independent", () => {
  for (const [path, expected] of CASES) {
    assert.equal(classifyPath(path), expected);
    assert.equal(classifyPath(path), expected);
  }
});

test("readPriority orders core before non-core before discounted", () => {
  assert.equal(readPriority("core"), 0);
  assert.equal(readPriority("non-core"), 1);
  for (const cls of ["test", "fixture", "vendored", "example"] as const) {
    assert.equal(readPriority(cls), 2);
    assert.ok(DISCOUNTED.has(cls));
  }
  assert.ok(!DISCOUNTED.has("core"));
  assert.ok(!DISCOUNTED.has("non-core"));
});