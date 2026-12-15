// SPDX-License-Identifier: Apache-2.0
// Task 4.7: IaC key-spec extractor tests — Terraform, CloudFormation and
// Bicep fixtures including RSA-1024 and a P-256 spec.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { extractIac } from "../src/lib/extract/iac.js";
import { languageOf } from "../src/lib/languages.js";
import { classifyPath } from "../src/lib/pathclass.js";
import { rootPath } from "../src/lib/pkg-root.js";
import type { Finding } from "../src/types.js";

const FIX = rootPath("test", "fixtures", "crypto", "config");

function extract(rel: string): Finding[] {
  const text = readFileSync(`${FIX}/${rel}`, "utf8");
  const info = languageOf(rel);
  assert.equal(info.surface, "iac", `${rel} must resolve to the iac surface`);
  const out = extractIac({ path: rel, pathClass: classifyPath(rel), text });
  return out.findings;
}

const quantum = (fs: Finding[]) => fs.filter((f) => f.family === "classical-asymmetric");
const weak = (fs: Finding[]) => fs.filter((f) => f.severity === "red" || f.severity === "yellow");

test("terraform: KMS key specs are quantum findings; RSA-1024 is Red short-rsa", () => {
  const findings = extract("positive/infra/kms.tf");
  assert.ok(
    findings.some((f) => f.kind === "iac-key-spec" && f.algorithm === "RSA" && f.family === "classical-asymmetric"),
  );
  assert.ok(
    weak(findings).some((f) => f.weakness === "short-rsa" && f.algorithm === "RSA-1024" && f.severity === "red"),
  );
});

test("cloudformation: a P-256 spec is Yellow and ECDSA; an RSA_2048 spec is quantum", () => {
  const findings = extract("positive/cloudformation/template.yaml");
  assert.ok(
    weak(findings).some((f) => f.weakness === "p-256" && f.algorithm === "P-256" && f.severity === "yellow"),
    "ECC_NIST_P256 must raise the P-256 Yellow finding",
  );
  assert.ok(quantum(findings).some((f) => f.algorithm === "ECDSA"), "ECC_NIST_P256 maps to ECDSA");
  assert.ok(quantum(findings).some((f) => f.algorithm === "RSA"), "RSA_2048 spec");
});

test("bicep: Azure key vault kty values are parsed", () => {
  const findings = extract("positive/bicep/main.bicep");
  assert.ok(quantum(findings).some((f) => f.algorithm === "RSA"), "RSA-HSM");
  assert.ok(quantum(findings).some((f) => f.algorithm === "ECDSA"), "EC-HSM maps to ECDSA");
});

test("negative: symmetric KMS specs are not findings", () => {
  const findings = extract("negative/infra/kms.tf");
  assert.deepEqual(findings, []);
});