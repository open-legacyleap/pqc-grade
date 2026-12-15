// SPDX-License-Identifier: Apache-2.0
// Task 4.5: DER/PEM reader tests. Behavioral cases ported from the upstream
// reference's crypto rule test suite (describe '4.5 DER/PEM key material'),
// plus bounds and fuzz checks. Verifies that no key bytes, certificate bodies,
// subject names or serial numbers appear in output.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { generateKeyPairSync } from "node:crypto";

import { readKeyMaterial, KEYSTORE_EXT, KEY_MATERIAL_EXT, MAX_KEY_MATERIAL_BYTES } from "../src/lib/der.js";
import { extractKeyMaterial, isKeyMaterialFile } from "../src/lib/extract/key-material.js";
import { rootPath } from "../src/lib/pkg-root.js";

const KEYS = rootPath("test", "fixtures", "crypto", "keys");

function readFixture(name: string): Buffer {
  return readFileSync(joinKeys(name));
}
function joinKeys(name: string): string {
  return `${KEYS}/${name}`;
}

test("EC P-256 certificate → ECDSA-P256 key material, no key bytes in the finding", () => {
  const pem = readFixture("ec-p256-cert.pem");
  const findings = extractKeyMaterial({ path: "ec-p256-cert.pem", pathClass: "fixture", buffer: pem });
  const ec = findings.find((f) => f.algorithm === "ECDSA-P256");
  assert.ok(ec, "expected an ECDSA-P256 finding");
  assert.equal(ec.kind, "key-material");
  assert.equal(ec.basis, "measured");
  // The certificate body must not appear anywhere in the serialized output.
  const pemBody = pem.toString("utf8").split("\n")[1] ?? "";
  const json = JSON.stringify(findings);
  assert.equal(json.includes(pemBody.slice(0, 24)), false);
  // Subject names and serial numbers must not appear either.
  assert.equal(json.includes("pqcgrade-fixture"), false);
  // P-256 is a Yellow strength finding under the CNSA 2.0 profile.
  assert.ok(findings.some((f) => f.algorithm === "P-256" && f.severity === "yellow" && f.weakness === "p-256"));
});

test("RSA certificates (PEM and DER) carry the modulus size", () => {
  const pemFindings = extractKeyMaterial({ path: "rsa-2048-cert.pem", pathClass: "fixture", buffer: readFixture("rsa-2048-cert.pem") });
  assert.ok(pemFindings.some((f) => f.algorithm === "RSA" && f.keySizeBits === 2048));
  const derFindings = extractKeyMaterial({ path: "rsa-2048-cert.der", pathClass: "fixture", buffer: readFixture("rsa-2048-cert.der") });
  assert.ok(derFindings.some((f) => f.algorithm === "RSA" && f.keySizeBits === 2048));
});

test("a 1024-bit public key is short-rsa", () => {
  const findings = extractKeyMaterial({ path: "rsa-1024-public.pem", pathClass: "fixture", buffer: readFixture("rsa-1024-public.pem") });
  assert.ok(findings.some((f) => f.weakness === "short-rsa" && f.algorithm === "RSA-1024" && f.severity === "red"));
});

test("a private-key PEM produces an algorithm-only finding; keystores are opaque", () => {
  const { privateKey } = generateKeyPairSync("ed25519");
  const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  const findings = extractKeyMaterial({ path: "deploy/keys/signing.key", pathClass: "core", buffer: Buffer.from(pem) });
  const k = findings.find((f) => f.kind === "key-material");
  assert.ok(k);
  assert.equal(k.algorithm, "Ed25519");
  assert.equal(k.family, "classical-asymmetric");
  const json = JSON.stringify(findings);
  assert.equal(json.includes(pem.split("\n")[1]?.slice(0, 16) ?? "\u0000"), false, "no key material in output");

  const jks = extractKeyMaterial({ path: "deploy/keys/app.jks", pathClass: "core", buffer: Buffer.from([0xfe, 0xed, 0xfe, 0xed, 0, 0, 0, 2]) });
  assert.ok(jks.some((f) => f.algorithm === "opaque" && f.severity === "info"));
});

test("PKCS#1 / PKCS#8 RSA private keys report modulus bits only", () => {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 1024 });
  for (const type of ["pkcs1", "pkcs8"] as const) {
    const pem = privateKey.export({ type, format: "pem" }).toString();
    const materials = readKeyMaterial("k.pem", Buffer.from(pem));
    assert.deepEqual(materials, [{ algorithm: "RSA", block: "private-key", line: 1, pqc: false, key_bits: 1024 }]);
  }
});

test("encrypted PEM bodies are opaque", () => {
  const encrypted = [
    "-----BEGIN RSA PRIVATE KEY-----",
    "Proc-Type: 4,ENCRYPTED",
    "DEK-Info: AES-256-CBC,0123456789ABCDEF",
    "",
    "U29tZSBlbmNyeXB0ZWQgYm9keSB0aGF0IGlzIG5vdCBERVI=",
    "-----END RSA PRIVATE KEY-----",
    "",
  ].join("\n");
  const materials = readKeyMaterial("encrypted.key", Buffer.from(encrypted));
  assert.equal(materials.length, 1);
  assert.equal(materials[0]?.algorithm, "opaque");
  assert.equal(materials[0]?.block, "private-key");
});

test("OpenSSH public key lines are recognized", () => {
  const text = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIExample example@host\n";
  const materials = readKeyMaterial("id.pub", Buffer.from(text));
  assert.equal(materials.length, 1);
  assert.equal(materials[0]?.algorithm, "Ed25519");
  assert.equal(materials[0]?.block, "ssh-public-key");
});

test("bounds: oversized inputs are refused; extension helpers agree", () => {
  const oversized = Buffer.alloc(MAX_KEY_MATERIAL_BYTES + 1, 0x30);
  assert.deepEqual(readKeyMaterial("big.pem", oversized), []);
  assert.ok(isKeyMaterialFile("cert.pem"));
  assert.ok(isKeyMaterialFile("key.der"));
  assert.ok(isKeyMaterialFile("store.jks"));
  assert.equal(isKeyMaterialFile("main.ts"), false);
  assert.ok(KEY_MATERIAL_EXT.test("x.pem"));
  assert.ok(KEYSTORE_EXT.test("x.pfx"));
});

test("fuzz: random inputs never throw and never leak input bytes", () => {
  // Deterministic LCG so the fuzz run is reproducible.
  let seed = 0x5eed;
  const rand = (): number => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed;
  };
  const knownAlgorithms = new Set([
    "RSA", "DSA", "DH", "X25519", "X448", "Ed25519", "Ed448",
    "ML-DSA-44", "ML-DSA-65", "ML-DSA-87", "ML-KEM-512", "ML-KEM-768", "ML-KEM-1024",
    "SLH-DSA", "opaque",
  ]);
  for (let iteration = 0; iteration < 500; iteration++) {
    const length = rand() % 300;
    const buf = Buffer.alloc(length);
    for (let i = 0; i < length; i++) buf[i] = rand() % 256;
    // Sometimes start with a valid DER sequence tag to exercise deeper paths.
    if (length > 4 && rand() % 2 === 0) buf[0] = 0x30;
    let materials;
    try {
      materials = readKeyMaterial("fuzz.pem", buf);
    } catch (err) {
      assert.fail(`readKeyMaterial threw on iteration ${iteration}: ${String(err)}`);
    }
    const json = JSON.stringify(materials);
    for (const m of materials) {
      assert.ok(knownAlgorithms.has(m.algorithm) || /^ECDSA-/.test(m.algorithm), `unknown algorithm ${m.algorithm}`);
    }
    // No run of input bytes (>= 8 bytes) may appear in the output.
    if (length >= 8) {
      for (let off = 0; off + 8 <= length; off += 16) {
        const slice = buf.subarray(off, off + 8).toString("hex");
        assert.equal(json.includes(slice), false, "input bytes leaked into output");
      }
    }
  }
});