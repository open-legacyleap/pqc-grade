// SPDX-License-Identifier: Apache-2.0
// Task 4.3/4.4: source extraction engine tests. Behavioral cases are ported
// from the upstream reference's crypto rule test suite and run against the
// fixture corpus in test/fixtures/crypto (key fixtures regenerated with
// PQC Grade subjects; see THIRD_PARTY.md).

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { extractFromText, type TextExtractionOutput } from "../src/lib/extract/engine.js";
import { languageOf } from "../src/lib/languages.js";
import { classifyPath } from "../src/lib/pathclass.js";
import { walkTree } from "../src/lib/walk.js";
import { rootPath } from "../src/lib/pkg-root.js";
import type { Finding, SuppressedMatch } from "../src/types.js";

const FIX = rootPath("test", "fixtures", "crypto");

function extract(relPath: string, surfaceOverride?: string): TextExtractionOutput {
  const text = readFileSync(join(FIX, relPath), "utf8");
  const info = languageOf(relPath);
  return extractFromText({
    path: relPath,
    pathClass: classifyPath(relPath),
    surface: surfaceOverride ?? info.family ?? "config",
    text,
  });
}

function extractDir(relDir: string): { findings: Finding[]; suppressed: number; hybridCredits: number } {
  const abs = join(FIX, relDir);
  const walk = walkTree(abs);
  const findings: Finding[] = [];
  let suppressed = 0;
  let hybridCredits = 0;
  for (const file of walk.files) {
    const rel = join(relDir, file.path);
    const out = extract(rel);
    findings.push(...out.findings);
    suppressed += out.suppressed.length;
    hybridCredits += out.hybridCredits.length;
  }
  return { findings, suppressed, hybridCredits };
}

const quantum = (fs: Finding[]) => fs.filter((f) => f.family === "classical-asymmetric");
const pqcUse = (fs: Finding[]) =>
  fs.filter((f) => f.kind === "pqc-use" || f.kind === "hybrid-component" || f.family.startsWith("pqc") || f.family === "hybrid");
const weak = (fs: Finding[]) => fs.filter((f) => f.severity === "red" || f.severity === "yellow");
const has = (fs: Finding[], p: Partial<Finding>) =>
  fs.some((f) => Object.entries(p).every(([k, v]) => (f as unknown as Record<string, unknown>)[k] === v));

function inline(files: Record<string, string>): { findings: Finding[]; suppressed: SuppressedMatch[] } {
  const findings: Finding[] = [];
  const suppressed: SuppressedMatch[] = [];
  for (const [rel, text] of Object.entries(files)) {
    const info = languageOf(rel);
    const out = extractFromText({
      path: rel,
      pathClass: classifyPath(rel),
      surface: info.family ?? "config",
      text,
    });
    findings.push(...out.findings);
    suppressed.push(...out.suppressed);
  }
  return { findings, suppressed };
}

// ---------------------------------------------------------------------------
// Per-ecosystem fixtures
// ---------------------------------------------------------------------------

test("java positive: RSA/ECDSA/ECDH call sites, ML-KEM credited, red weaknesses", () => {
  const { findings } = extractDir("java/positive");
  const file = "java/positive/src/main/java/com/acme/auth/TokenSigner.java";
  assert.ok(has(quantum(findings), { file, line: 7, algorithm: "RSA", kind: "call-site" }));
  const rsaFinding = quantum(findings).find((f) => f.file === file && f.line === 7);
  assert.equal(rsaFinding?.pathClass.value, "core");
  assert.equal(rsaFinding?.pathClass.basis, "estimated");
  assert.ok(has(quantum(findings), { algorithm: "ECDSA" }));
  assert.ok(has(quantum(findings), { algorithm: "ECDH" }));
  assert.ok(has(pqcUse(findings), { algorithm: "ML-KEM", kind: "pqc-use" }));
  assert.ok(has(weak(findings), { file, line: 8, weakness: "short-rsa", algorithm: "RSA-1024", severity: "red" }));
  assert.ok(has(weak(findings), { file, line: 18, weakness: "weak-digest-security-use", algorithm: "MD5", severity: "red" }));
  assert.ok(has(weak(findings), { weakness: "legacy-cipher", algorithm: "DES", severity: "red" }));
  assert.ok(has(weak(findings), { weakness: "ecb-mode", severity: "red" }));
  assert.ok(has(weak(findings), { file, line: 23, weakness: "static-iv", algorithm: "IV", severity: "red" }));
  // The static IV finding never carries the literal bytes.
  const iv = findings.find((f) => f.weakness === "static-iv");
  assert.ok(iv);
  assert.equal(JSON.stringify(iv).includes("0,0,0"), false);
});

test("java negative: no findings", () => {
  const { findings } = extractDir("java/negative");
  assert.deepEqual(quantum(findings), []);
  assert.deepEqual(weak(findings), []);
});

for (const eco of ["js", "py", "go", "csharp", "rust"]) {
  test(`${eco} positive: classical findings and PQC credit`, () => {
    const { findings } = extractDir(`${eco}/positive`);
    assert.ok(quantum(findings).length > 0, `${eco}: expected quantum findings`);
    assert.ok(pqcUse(findings).length > 0, `${eco}: expected PQC credit`);
  });
  test(`${eco} negative: no exposure/strength findings`, () => {
    const { findings } = extractDir(`${eco}/negative`);
    assert.deepEqual(quantum(findings), []);
    assert.deepEqual(weak(findings), []);
  });
}

// Delphi has no post-quantum library surface yet, so there is no PQC credit to
// assert; the positive fixture must cover each classical and weak-crypto family.
test("delphi positive: classical, weak-cipher, ECB and short-RSA findings", () => {
  const { findings } = extractDir("delphi/positive");
  const algs = new Set(quantum(findings).map((f) => f.algorithm));
  assert.ok(algs.has("RSA"), "LockBox / CryptoAPI RSA");
  assert.ok(algs.has("ECDH"), "OpenSSL ECDH via the Indy/ICS bindings");
  const kinds = new Set(weak(findings).map((f) => f.weakness));
  for (const kind of ["short-rsa", "legacy-cipher", "ecb-mode", "weak-digest-security-use"]) {
    assert.ok(kinds.has(kind as never), `delphi: expected ${kind}`);
  }
});

test("delphi negative: SHA-2 content hashing and Pascal comments are not findings", () => {
  const { findings } = extractDir("delphi/negative");
  assert.deepEqual(quantum(findings), []);
  assert.deepEqual(weak(findings), []);
});

test("delphi comments in {...} and (*...*) never match", () => {
  const { findings } = inline({
    "src/A.pas": "{ TLbRSA.Create }\n(* RSA_sign(x) *)\n// TDCP_rc4\n",
  });
  assert.deepEqual(findings, []);
});

// ---------------------------------------------------------------------------
// Comment skipping
// ---------------------------------------------------------------------------

test("comment-only lines never match", () => {
  const { findings } = inline({
    "src/a.ts": "// generateKeyPairSync('rsa')\n/* createECDH('x') */\n * publicEncrypt(\n",
  });
  assert.deepEqual(findings, []);
});

// ---------------------------------------------------------------------------
// MD5/SHA-1 context gating and suppression
// ---------------------------------------------------------------------------

test("MD5 for a password is Red; MD5 for an ETag is suppressed and counted", () => {
  const pos = extractDir("py/positive");
  assert.ok(
    has(weak(pos.findings), {
      file: "py/positive/app/auth/login.py",
      weakness: "weak-digest-security-use",
      algorithm: "MD5",
      severity: "red",
    }),
  );
  const neg = extractDir("py/negative");
  assert.deepEqual(weak(neg.findings), []);
  assert.ok(neg.suppressed >= 2, "cache-key style MD5 uses must be suppressed and counted");
});

test("MD5 used as a cache key produces no finding and increases the suppressed count", () => {
  const { findings, suppressed } = inline({
    "src/util.ts": "import { createHash } from 'crypto';\nconst etag = createHash('md5').update(body).digest('hex');\n",
  });
  assert.deepEqual(findings, []);
  assert.equal(suppressed.length, 1);
  assert.equal(suppressed[0]?.source, "context");
});

test("Python digest imported by name is gated like the qualified call", () => {
  const run = (text: string): Finding[] => {
    const { findings } = inline({ "app/auth/x.py": text });
    return findings.filter((f) => f.weakness === "weak-digest-security-use");
  };
  assert.ok(run("from hashlib import md5 as h\nok = stored == h(password.encode()).hexdigest()\n").some((f) => f.algorithm === "MD5" && f.line === 2));
  assert.ok(run("from hashlib import sha1, sha256\nsig = sha1(secret + msg).digest()\n").some((f) => f.algorithm === "SHA-1" && f.line === 2));
  assert.ok(run("from Crypto.Hash import MD5 as M\ntoken = M.new(password).hexdigest()\n").some((f) => f.algorithm === "MD5" && f.line === 2));
  // No import of the name in this file: a local helper called md5() is not a digest finding.
  assert.deepEqual(run("def md5(x):\n    return x\npassword = md5(password)\n"), []);
});

test("MD5 with no security identifier nearby is not a finding", () => {
  const { findings } = inline({
    "src/util.py": "import hashlib\n\n\ndef shard(name):\n    return hashlib.md5(name.encode()).hexdigest()[:2]\n",
  });
  assert.deepEqual(weak(findings), []);
});

test("one-hop wrapper context: call sites supply the digest's context", () => {
  const MD5SUM =
    "package user\n\nfunc Md5Sum(text string) string {\n\thasher := md5.New()\n\thasher.Write([]byte(text))\n\treturn hex.EncodeToString(hasher.Sum(nil))\n}\n";
  const run = (text: string) => {
    const { findings, suppressed } = inline({ "user/user.go": text });
    return { found: findings.filter((f) => f.weakness === "weak-digest-security-use"), suppressed };
  };

  // A function named Md5Sum no longer suppresses its own digest, but without a
  // security context at any call site there is still no finding.
  let r = run(MD5SUM);
  assert.equal(r.suppressed.length, 0);
  assert.deepEqual(r.found, []);

  // govwa shape: a same-file call with a password makes the md5.New() line Red.
  r = run(
    `${MD5SUM}\nfunc Login(w http.ResponseWriter, r *http.Request) {\n\tpass := Md5Sum(r.FormValue("password"))\n\t_ = pass\n}\n`,
  );
  assert.ok(r.found.some((f) => f.algorithm === "MD5" && f.line === 4 && f.severity === "red"));
  assert.equal(r.suppressed.length, 0);

  // A wrapper used only for checksums is suppressed and counted.
  r = run(
    "package dl\n\nfunc fileChecksum(p string) string {\n\th := md5.New()\n\treturn hex.EncodeToString(h.Sum(nil))\n}\n\nfunc verify(p string) bool {\n\tdownloadChecksum := fileChecksum(p)\n\treturn downloadChecksum == want\n}\n",
  );
  assert.deepEqual(r.found, []);
  assert.equal(r.suppressed.length, 1);

  // A wrapper with no calls: no finding, not suppressed.
  r = run("package dl\n\nfunc unusedHash(p string) string {\n\th := md5.New()\n\treturn hex.EncodeToString(h.Sum(nil))\n}\n");
  assert.deepEqual(r.found, []);
  assert.equal(r.suppressed.length, 0);
});

test("SHA-1 as the RSA-OAEP hash is suppressed and counted", () => {
  const { findings, suppressed } = inline({
    "src/auth/kek.go":
      "func unwrap(key *rsa.PrivateKey, jek []byte) ([]byte, error) {\n\treturn rsa.DecryptOAEP(sha1.New(), rand.Reader, key, jek, []byte{})\n}\n",
  });
  assert.equal(findings.some((f) => f.weakness === "weak-digest-security-use"), false);
  assert.equal(suppressed.length, 1);
});

// ---------------------------------------------------------------------------
// Static IV and cipher precision
// ---------------------------------------------------------------------------

test("static IV: variable IVs are not findings; constant IVs are", () => {
  const run = (text: string): Finding[] => inline({ "src/x.java": text }).findings;
  assert.equal(run("return new GCMParameterSpec(BLOCK_SIZE, iv);").some((f) => f.weakness === "static-iv"), false);
  assert.equal(run("new IvParameterSpec(iv)").some((f) => f.weakness === "static-iv"), false);
  assert.ok(run("new GCMParameterSpec(128, FIXED_IV)").some((f) => f.weakness === "static-iv"));
  assert.ok(run("new IvParameterSpec(new byte[] { 0, 1, 2 })").some((f) => f.weakness === "static-iv"));
});

test("HS256 (a MAC) is not a SHA-256 signature finding; ES256 and SHA256withRSA are", () => {
  const js = inline({ "src/x.js": "jwt.sign(p, secret, { algorithm: 'HS256' })" }).findings;
  assert.equal(js.some((f) => f.weakness === "sha256-in-signature"), false);
  const javaMac = inline({ "src/x.java": 'new SecretKeySpec(bytes, "HmacSHA256")' }).findings;
  assert.equal(javaMac.some((f) => f.weakness === "sha256-in-signature"), false);
  const jsEs = inline({ "src/x.js": "jwt.sign(p, key, { algorithm: 'ES256' })" }).findings;
  assert.ok(jsEs.some((f) => f.weakness === "sha256-in-signature"));
  const javaSig = inline({ "src/x.java": 'Signature.getInstance("SHA256withRSA")' }).findings;
  assert.ok(javaSig.some((f) => f.weakness === "sha256-in-signature"));
});

test("AES-128-GCM is a Yellow strength finding, not Red", () => {
  const { findings } = inline({
    "src/vault.ts":
      "import { createCipheriv, randomBytes } from 'node:crypto';\nexport const seal = (k: Buffer) => createCipheriv('aes-128-gcm', k, randomBytes(12));\n",
  });
  const yellows = findings.filter((f) => f.severity === "yellow");
  assert.equal(yellows.length, 1);
  assert.equal(yellows[0]?.weakness, "aes-128");
  assert.equal(yellows[0]?.algorithm, "AES-128");
});

// ---------------------------------------------------------------------------
// Config surfaces: TLS, SSH, IaC, JWT
// ---------------------------------------------------------------------------

test("config positive: TLS groups, SSH lists, KMS spec, JWT alg and weak ciphers", () => {
  const nginx = extract("config/positive/deploy/nginx/site.conf");
  assert.ok(has(quantum(nginx.findings), { file: "config/positive/deploy/nginx/site.conf", kind: "tls-config", algorithm: "ECDH" }));
  assert.ok(has(weak(nginx.findings), { weakness: "legacy-cipher" }));

  const sshd = extract("config/positive/etc/ssh/sshd_config", "ssh-config");
  assert.ok(has(quantum(sshd.findings), { kind: "ssh-config", algorithm: "RSA" }));
  assert.ok(has(quantum(sshd.findings), { kind: "ssh-config", algorithm: "DH" }));
  assert.ok(has(weak(sshd.findings), { weakness: "legacy-cipher" }));

  const kms = extract("config/positive/infra/kms.tf", "iac");
  assert.ok(has(quantum(kms.findings), { kind: "iac-key-spec", algorithm: "RSA" }));
  assert.ok(has(weak(kms.findings), { weakness: "short-rsa", algorithm: "RSA-1024" }));

  const auth = extract("config/positive/config/auth.yaml", "config");
  assert.ok(has(quantum(auth.findings), { kind: "jwt-alg", algorithm: "RSA" }));
});

test("config negative: commented-out curves and symmetric KMS specs are not findings", () => {
  const nginx = extract("config/negative/deploy/nginx/site.conf");
  const kms = extract("config/negative/infra/kms.tf", "iac");
  assert.deepEqual(nginx.findings, []);
  assert.deepEqual(kms.findings, []);
});

// ---------------------------------------------------------------------------
// Hybrid credits (design D5)
// ---------------------------------------------------------------------------

test("hybrid TLS group credits the key-exchange path and records the exemption", () => {
  const hybrid = extractDir("config/hybrid");
  assert.ok(has(pqcUse(hybrid.findings), { file: "config/hybrid/deploy/nginx/site.conf", algorithm: "X25519MLKEM768" }));
  // No classical quantum findings survive in the TLS or SSH configs.
  assert.deepEqual(quantum(hybrid.findings.filter((f) => f.kind === "tls-config")), []);
  assert.deepEqual(quantum(hybrid.findings.filter((f) => f.kind === "ssh-config")), []);
  assert.ok(has(pqcUse(hybrid.findings), { file: "config/hybrid/etc/ssh/sshd_config" }));
  // The exemption is listed as an estimated credit.
  assert.ok(hybrid.hybridCredits >= 1, "hybrid exemption must be recorded");
});

test("X25519 inside an mlkem768x25519 construction is credited, not counted", () => {
  const GO_HYBRID =
    'package agessh\n\nimport (\n\t"crypto/ecdh"\n\t"crypto/rand"\n)\n\nconst recipientType = "mlkem768x25519"\n\nfunc wrap() {\n\tk, _ := ecdh.X25519().GenerateKey(rand.Reader)\n\t_ = k\n}\n';
  const out = extractFromText({ path: "agessh/recipient.go", pathClass: "core", surface: "go", text: GO_HYBRID });
  assert.deepEqual(out.findings.filter((f) => f.family === "classical-asymmetric" && f.algorithm === "X25519"), []);
  assert.ok(has(out.findings, { algorithm: "X25519", kind: "hybrid-component", line: 11 }));
  assert.ok(has(out.findings, { kind: "pqc-use", algorithm: "X25519MLKEM768", line: 8 }));
  assert.ok(out.hybridCredits.length >= 1);
  assert.equal(out.hybridCredits[0]?.inNonTransportConfig, true);
});

test("an Ed25519 signature in a hybrid file is still counted", () => {
  const GO_HYBRID =
    'package agessh\n\nimport (\n\t"crypto/ecdh"\n\t"crypto/rand"\n)\n\nconst recipientType = "mlkem768x25519"\n\nfunc wrap() {\n\tk, _ := ecdh.X25519().GenerateKey(rand.Reader)\n\t_ = k\n}\n';
  const GO_SIGN =
    'func sign(priv ed25519.PrivateKey, m []byte) []byte {\n\tpub, _, _ := ed25519.GenerateKey(rand.Reader)\n\t_ = pub\n\treturn ed25519.Sign(priv, m)\n}\n';
  const out = extractFromText({ path: "agessh/recipient.go", pathClass: "core", surface: "go", text: `${GO_HYBRID}\nimport "crypto/ed25519"\n\n${GO_SIGN}` });
  assert.ok(out.findings.some((f) => f.family === "classical-asymmetric" && f.algorithm === "Ed25519"));
  assert.equal(out.findings.some((f) => f.family === "classical-asymmetric" && f.algorithm === "X25519"), false);
});

test("a file with ML-KEM but no hybrid identifier still counts X25519", () => {
  const out = extractFromText({
    path: "crypto/kem.go",
    pathClass: "core",
    surface: "go",
    text: "package kem\n\nfunc gen() {\n\tk, _ := mlkem.GenerateKey768()\n\t_ = k\n\tx, _ := ecdh.X25519().GenerateKey(rand.Reader)\n\t_ = x\n}\n",
  });
  assert.ok(out.findings.some((f) => f.family === "classical-asymmetric" && f.algorithm === "X25519"));
  assert.equal(out.findings.some((f) => f.kind === "hybrid-component"), false);
});

// Task 8.3 comparison fix: golang-jwt/jwt implements ML-DSA through the Go
// 1.27 standard library (crypto/mldsa), which the upstream rule pack did not
// cover. The Go PQC rule was extended; this pins the behavior.
test("Go crypto/mldsa ML-DSA use is detected with FIPS class and parameter sets", () => {
  const out = extractFromText({
    path: "internal/sign/mldsa.go",
    pathClass: "core",
    surface: "go",
    text:
      'package sign\n\nimport (\n\t"crypto/mldsa"\n\t"crypto/rand"\n)\n\nvar (\n\tMethodMLDSA44 = "ML-DSA-44"\n\tMethodMLDSA65 = "ML-DSA-65"\n)\n\nfunc Keys() {\n\tpriv, err := mldsa.GenerateKey(mldsa.MLDSA44(), rand.Reader)\n\tif err != nil {\n\t\treturn\n\t}\n\t_ = priv.PublicKey\n}\n',
  });
  const pqc = pqcUse(out.findings);
  assert.ok(pqc.length > 0, "ML-DSA use detected");
  assert.ok(pqc.every((f) => f.algorithm === "ML-DSA"), "all detections normalize to ML-DSA");
  assert.ok(pqc.every((f) => f.stdClass === "fips"), "ML-DSA is a FIPS 204 family");
  const sets = new Set(pqc.map((f) => f.paramSet).filter((s): s is string => Boolean(s)));
  assert.ok(sets.has("ML-DSA-44"), "ML-DSA-44 parameter set visible");
  assert.ok(sets.has("ML-DSA-65"), "ML-DSA-65 parameter set visible");
});

test("X-Wing and Kyber768X25519 are hybrid constructions too", () => {
  for (const ident of ["XWing", "x-wing", "Kyber768X25519"]) {
    const out = extractFromText({
      path: "src/kex.go",
      pathClass: "non-core",
      surface: "go",
      text: `// ${ident}\nvar scheme = "${ident}"\nvar k = ecdh.X25519()\n`,
    });
    assert.ok(out.findings.some((f) => f.kind === "hybrid-component" && f.algorithm === "X25519"), ident);
  }
});

test("a compose file listing a hybrid group beside classical groups yields adoption only", () => {
  const out = extractFromText({
    path: "postgresql/docker-compose.yml",
    pathClass: "non-core",
    surface: "config",
    text: 'services:\n  db:\n    environment:\n      DEFAULT_GROUPS: "x25519:x448:prime256v1:secp384r1:mlkem768:X25519MLKEM768"\n',
  });
  assert.ok(has(pqcUse(out.findings), { kind: "pqc-use", algorithm: "X25519MLKEM768" }));
  assert.deepEqual(quantum(out.findings), []);
  assert.deepEqual(weak(out.findings), []);
});

test("a classical-only P-256 line is still a Yellow finding", () => {
  const out = extractFromText({ path: "compose/docker-compose.yml", pathClass: "non-core", surface: "config", text: "CURVE: prime256v1\n" });
  assert.ok(has(out.findings, { severity: "yellow", algorithm: "P-256" }));
});

// ---------------------------------------------------------------------------
// Agility inputs and determinism
// ---------------------------------------------------------------------------

test("config-selected algorithm detection", () => {
  const positives = [
    "alg = config.get('JWT_ALGORITHM')",
    "algorithm = os.environ[\"JWT_ALG\"]",
    "const alg = process.env.JWT_ALG;",
    "signer = settings.SIGNING_ALGORITHM",
    '@Value("${jwt.algorithm}") private String algorithm;',
    "kem := viper.GetString(\"crypto.kem\")",
    "String a = System.getenv(\"TLS_CIPHER\");",
  ];
  for (const line of positives) {
    const out = extractFromText({ path: "src/x", pathClass: "non-core", surface: "js", text: `${line}\n` });
    assert.equal(out.configSelected, true, line);
  }
  const negatives = [
    "key = os.environ[\"SIGNING_KEY\"]",
    "const k = process.env.ALGOLIA_KEY;",
    "settings.DEBUG = True",
  ];
  for (const line of negatives) {
    const out = extractFromText({ path: "src/x", pathClass: "non-core", surface: "js", text: `${line}\n` });
    assert.equal(out.configSelected, false, line);
  }
});

test("call-site tracking: files with direct primitive calls are flagged", () => {
  const out = extractFromText({
    path: "src/auth/jwt.ts",
    pathClass: "core",
    surface: "js",
    text: "import crypto from 'node:crypto';\nconst { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });\n",
  });
  assert.equal(out.callSite, true);
});

test("extraction is deterministic for identical input", () => {
  const input = { path: "src/auth/jwt.ts", pathClass: "core" as const, surface: "js", text: "generateKeyPairSync('rsa')\ncreateHash('md5').update(password)\n" };
  const a = extractFromText(input);
  const b = extractFromText(input);
  assert.deepEqual(a, b);
});