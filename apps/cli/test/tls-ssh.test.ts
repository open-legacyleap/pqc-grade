// SPDX-License-Identifier: Apache-2.0
// Task 4.6: TLS and SSH extractor tests — nginx, Apache, OpenSSL and
// sshd_config fixtures, plus hybrid-group crediting.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { extractTlsSsh } from "../src/lib/extract/tls-ssh.js";
import { languageOf } from "../src/lib/languages.js";
import { classifyPath } from "../src/lib/pathclass.js";
import { rootPath } from "../src/lib/pkg-root.js";
import type { Finding } from "../src/types.js";

const FIX = rootPath("test", "fixtures", "crypto", "config");

function extract(rel: string): { findings: Finding[]; hybridCredits: number } {
  const text = readFileSync(`${FIX}/${rel}`, "utf8");
  const info = languageOf(rel);
  const surface = info.surface ?? "config";
  assert.ok(surface === "tls-config" || surface === "ssh-config", `${rel} must resolve to a config surface, got ${surface}`);
  const out = extractTlsSsh({
    path: rel,
    pathClass: classifyPath(rel),
    surface,
    text,
  });
  return { findings: out.findings, hybridCredits: out.hybridCredits.length };
}

const quantum = (fs: Finding[]) => fs.filter((f) => f.family === "classical-asymmetric");
const pqcUse = (fs: Finding[]) => fs.filter((f) => f.kind === "pqc-use");
const weak = (fs: Finding[]) => fs.filter((f) => f.severity === "red" || f.severity === "yellow");

test("nginx: group list and cipher list yield classical findings; weak ciphers are Red", () => {
  const { findings } = extract("positive/deploy/nginx/site.conf");
  assert.ok(quantum(findings).some((f) => f.kind === "tls-config" && f.algorithm === "ECDH"));
  assert.ok(quantum(findings).some((f) => f.kind === "tls-config" && f.algorithm === "RSA"));
  const reds = weak(findings).filter((f) => f.severity === "red");
  assert.ok(reds.some((f) => f.algorithm === "3DES"));
  assert.ok(reds.some((f) => f.algorithm === "RC4"));
});

test("apache: SSLOpenSSLConfCmd curves and SSLCipherSuite are parsed", () => {
  const { findings } = extract("positive/apache/httpd.conf");
  const algs = quantum(findings).map((f) => f.algorithm);
  assert.ok(algs.includes("X25519"), "X25519 from the Curves directive");
  assert.ok(algs.includes("ECDH"), "prime256v1 maps to ECDH");
  // ECDHE-RSA suites use RSA for authentication, not key exchange: no RSA kex finding.
  assert.equal(algs.includes("RSA"), false);
});

test("openssl: ssl_ecdh_curve and CipherString are parsed", () => {
  const { findings } = extract("positive/openssl/openssl.cnf");
  const algs = quantum(findings).map((f) => f.algorithm);
  assert.ok(algs.includes("X448"));
  assert.ok(algs.includes("ECDH"), "secp384r1 maps to ECDH");
  assert.ok(algs.includes("DH"), "ffdhe2048 maps to DH");
});

test("sshd_config: KexAlgorithms, HostKeyAlgorithms and Ciphers are parsed", () => {
  const { findings } = extract("positive/etc/ssh/sshd_config");
  const kex = quantum(findings).filter((f) => f.kind === "ssh-config" && f.use === "key-exchange");
  assert.ok(kex.some((f) => f.algorithm === "X25519"), "curve25519-sha256");
  assert.ok(kex.some((f) => f.algorithm === "DH"), "diffie-hellman-group1-sha1");
  const sigs = quantum(findings).filter((f) => f.kind === "ssh-config" && f.use === "signature");
  assert.ok(sigs.some((f) => f.algorithm === "RSA"), "ssh-rsa host key");
  assert.ok(sigs.some((f) => f.algorithm === "Ed25519"), "ssh-ed25519 host key");
  assert.ok(weak(findings).some((f) => f.algorithm === "3DES"), "3des-cbc cipher");
});

test("hybrid TLS group credits the classical components and records exemptions", () => {
  const { findings, hybridCredits } = extract("hybrid/deploy/nginx/site.conf");
  assert.ok(pqcUse(findings).some((f) => f.algorithm === "X25519MLKEM768"));
  assert.deepEqual(quantum(findings), [], "classical groups on a hybrid line are not counted");
  assert.ok(hybridCredits >= 1, "each exemption is recorded");
});

test("hybrid SSH KEX credits the classical component and records the exemption", () => {
  const { findings, hybridCredits } = extract("hybrid/etc/ssh/sshd_config");
  assert.ok(pqcUse(findings).some((f) => f.algorithm === "X25519MLKEM768"));
  assert.deepEqual(quantum(findings), [], "curve25519-sha256 beside a hybrid method is not counted");
  assert.ok(hybridCredits >= 1);
});

test("negative configs yield no findings", () => {
  const nginx = extract("negative/deploy/nginx/site.conf");
  assert.deepEqual(nginx.findings, []);
});