// SPDX-License-Identifier: Apache-2.0
// Task 4.1: rule loader and citation check. The bundled rule data must load
// with every row cited and every pattern compiling; a planted uncited or
// broken rule must fail. Also covers the declarative algorithm/use resolution.

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  loadRules,
  ruleProblems,
  rulesForSurface,
  resolveAlgorithm,
  resolveUse,
  engineRegex,
  firstCapture,
  type DetectionRule,
} from "../src/lib/rules.js";

const VALID_CITATION = {
  document: "NIST IR 8547",
  section: "Table 2",
  edition: "October 2026",
  retrieved: "2026-12-15",
};

function validRule(overrides: Partial<DetectionRule> = {}): DetectionRule {
  return {
    id: "test-rule",
    surface: "js",
    kind: "call-site",
    severity: "quantum",
    pattern: { source: "\\btest\\(", flags: "" },
    algorithm: { literal: "RSA" },
    description: "test",
    citation: VALID_CITATION,
    ...overrides,
  };
}

test("rules: bundled data loads — every rule cited, every pattern compiles", () => {
  const data = loadRules();
  assert.ok(data.rules.length >= 90, `expected the v1 rule pack, got ${data.rules.length}`);
  assert.equal(data.inventory.length, 12);
  assert.ok(data.engine.ruleDataVersion.includes("pqcgrade-rules"));
});

test("rules: planted uncited rule fails validation", () => {
  const planted = validRule();
  delete (planted as { citation?: unknown }).citation;
  const problems = ruleProblems(planted, "planted");
  assert.ok(problems.length > 0);
  assert.ok(problems.some((p) => p.includes("citation")));
});

test("rules: planted rule with a broken pattern fails validation", () => {
  const planted = validRule({ pattern: { source: "(unclosed", flags: "" } });
  const problems = ruleProblems(planted, "planted");
  assert.ok(problems.some((p) => p.includes("pattern")));
});

test("rules: v1 languages present, stretch present, deferred absent", () => {
  const data = loadRules();
  const surfaces = new Set(data.rules.map((r) => r.surface));
  for (const surface of ["java", "js", "py", "go", "csharp", "rust", "delphi", "tls-config", "ssh-config", "iac", "any"]) {
    assert.ok(surfaces.has(surface), `missing surface ${surface}`);
  }
  assert.equal(surfaces.has("ruby"), false, "ruby is deferred in v1");
  assert.equal(surfaces.has("php"), false, "php is deferred in v1");
});

test("rules: MD5/SHA-1 rules carry the security context gate", () => {
  const data = loadRules();
  const digestRules = data.rules.filter((r) => r.id.endsWith("-md5") || r.id.endsWith("-sha1"));
  assert.ok(digestRules.length >= 8);
  for (const rule of digestRules) {
    assert.equal(rule.context, "security", `${rule.id} must be context-gated`);
  }
});

test("rules: multi-emit and hybrid-exempt rules are present", () => {
  const data = loadRules();
  const multi = data.rules.filter((r) => r.multi).map((r) => r.multi);
  assert.ok(multi.includes("tls-groups"));
  assert.ok(multi.includes("tls-ciphers-kex"));
  assert.ok(multi.includes("ssh-algorithms"));
  for (const id of ["tls-groups", "tls-ciphers-kex", "p256", "iac-p256"]) {
    assert.ok(data.engine.hybridLineExempt.includes(id), `${id} must be hybrid-line exempt`);
  }
});

test("rules: engine constants compile", () => {
  const data = loadRules();
  for (const name of [
    "securityContext",
    "nonSecurityContext",
    "hybridCodeSource",
    "hybridGroup",
    "configSelected",
    "cbomFile",
    "cbomContent",
    "rsaNear",
  ] as const) {
    assert.ok(engineRegex(data, name) instanceof RegExp, name);
  }
});

test("rules: 'any' rules apply to source and config, not to TLS/SSH lists", () => {
  const data = loadRules();
  const jsRules = rulesForSurface(data, "js");
  assert.ok(jsRules.some((r) => r.id === "jwt-asym-alg"), "jwt rule must apply to js");
  const tlsRules = rulesForSurface(data, "tls-config");
  assert.equal(tlsRules.some((r) => r.id === "jwt-asym-alg"), false, "jwt rule must not apply to tls");
  assert.ok(tlsRules.some((r) => r.id === "tls-groups"));
});

test("rules: algorithm resolution — literal, normalize, cases, map, prefix, full-match", () => {
  const data = loadRules();
  const byId = new Map(data.rules.map((r) => [r.id, r]));

  // Literal + asym normalization from the first capture (js-keypair).
  const keypair = byId.get("js-keypair")!;
  const m0 = new RegExp(keypair.pattern.source).exec("generateKeyPairSync('ec')");
  assert.ok(m0);
  assert.equal(resolveAlgorithm(keypair.algorithm, m0), "EC");

  // Cases with a default (js-ecdh).
  const ecdh = byId.get("js-ecdh")!;
  let m = new RegExp(ecdh.pattern.source).exec("createDiffieHellman(group)");
  assert.ok(m);
  assert.equal(resolveAlgorithm(ecdh.algorithm, m), "DH");
  m = new RegExp(ecdh.pattern.source).exec("createECDH('x')");
  assert.ok(m);
  assert.equal(resolveAlgorithm(ecdh.algorithm, m), "ECDH");

  // Prefix + capture (java-short-rsa).
  const shortRsa = byId.get("java-short-rsa")!;
  m = new RegExp(shortRsa.pattern.source).exec("kg.initialize(1024, secureRandom)");
  assert.ok(m);
  assert.equal(resolveAlgorithm(shortRsa.algorithm, m), "RSA-1024");

  // Map with default (rs-import-classical).
  const rsImport = byId.get("rs-import-classical")!;
  m = new RegExp(rsImport.pattern.source).exec("use ed25519_dalek::Keypair;");
  assert.ok(m);
  assert.equal(resolveAlgorithm(rsImport.algorithm, m), "Ed25519");

  // pqc normalization (go-pqc).
  const goPqc = byId.get("go-pqc")!;
  m = new RegExp(goPqc.pattern.source).exec('import "crypto/mlkem"');
  assert.ok(m);
  assert.equal(resolveAlgorithm(goPqc.algorithm, m), "ML-KEM");

  // Use resolution from the full match (go-classical).
  const goClassical = byId.get("go-classical")!;
  m = new RegExp(goClassical.pattern.source).exec("rsa.Sign(opts, digest)");
  assert.ok(m);
  assert.equal(resolveUse(goClassical.use, m), "signature");

  // Literal use (java-signature).
  const javaSig = byId.get("java-signature")!;
  assert.equal(resolveUse(javaSig.use, [] as unknown as RegExpExecArray), "signature");

  // firstCapture picks the first defined non-empty group.
  const re = /"(MD5|SHA1)with(?:RSA|ECDSA|DSA)"|"Hmac(MD5|SHA1)"/;
  m = re.exec('Signature.getInstance("HmacMD5")');
  assert.ok(m);
  assert.equal(firstCapture(m), "MD5");
});

test("rules: every rule's citation names document, section, edition and retrieval date", () => {
  const data = loadRules();
  for (const rule of [...data.rules, ...data.inventory]) {
    assert.ok(rule.citation.document.length > 0, rule.id);
    assert.ok(rule.citation.section.length > 0, rule.id);
    assert.ok(rule.citation.edition.length > 0, rule.id);
    assert.match(rule.citation.retrieved, /^\d{4}-\d{2}-\d{2}$/, rule.id);
  }
});