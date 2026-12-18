// One-off build tool: converts the extracted upstream rule pack into PQC
// Grade's declarative rule data (design D3). Requires the read-only upstream
// reference clone (see scripts/extract-upstream-rules.mjs; set
// UPSTREAM_REFERENCE if it is not at the default scratch location).
// The committed files under data/rules/ are the source of truth afterwards;
// this tool documents provenance and is re-run only when the upstream pack
// changes. Run:
//   node scripts/extract-upstream-rules.mjs
//   node scripts/build-rule-data.mjs
//
// Ruby and PHP rules are NOT emitted: those languages are deferred in v1 and
// reported uncovered. C# and Rust rules are emitted as stretch languages,
// enabled only when their fixture gate passes (tasks 4.8/4.9).

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const EXTRACTED = "/tmp/upstream-rules-extracted.json";
const OUT = new URL("../data/rules/", import.meta.url).pathname;

const extracted = JSON.parse(readFileSync(EXTRACTED, "utf8"));

const IR8547 = {
  document: "NIST IR 8547",
  edition: "October 2026",
  retrieved: "2026-12-15",
  url: "https://doi.org/10.6028/NIST.IR.8547",
};
const SP131A = {
  document: "NIST SP 800-131A Rev. 2",
  edition: "March 2019",
  retrieved: "2026-12-15",
  url: "https://doi.org/10.6028/NIST.SP.800-131Ar2",
};
const SP38A = {
  document: "NIST SP 800-38A",
  edition: "December 2001",
  retrieved: "2026-12-15",
  url: "https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-38a.pdf",
};
const RFC6151 = {
  document: "RFC 6151",
  edition: "March 2011",
  retrieved: "2026-12-15",
  url: "https://www.rfc-editor.org/rfc/rfc6151",
};
const RFC7465 = {
  document: "RFC 7465",
  edition: "February 2015",
  retrieved: "2026-12-15",
  url: "https://www.rfc-editor.org/rfc/rfc7465",
};
const CNSA = {
  document: "NSA CNSA 2.0 advisory",
  edition: "unknown",
  retrieved: "2026-12-15",
  url: "https://www.iad.gov/niyte/CNSA/default.cfm",
};
const PROJECT = {
  document: "PQC Grade specification: pqc-readiness-verdict",
  section: "Crypto agility and readiness grade",
  edition: "pqcgrade-v1",
  retrieved: "2026-12-15",
};

function cite(base, section) {
  return { ...base, section };
}

// Algorithm derivation forms:
//   { literal }
//   { from: "first-capture", normalize: "asym" | "pqc" }
//   { from: "capture", group: N, normalize | cases+default | map+default }
//   { from: "full-match", cases+default }
//   { prefix, from: "capture"|"first-capture", group? }
// Use derivation: { literal } | { from, cases, default } | omitted (unclassified)

const A = (spec) => spec;
const asymFirst = A({ from: "first-capture", normalize: "asym" });
const pqcFirst = A({ from: "first-capture", normalize: "pqc" });

// Per-rule overrides: algorithm derivation, use, citation, special handling.
// Rules not listed keep their literal algorithm and get a citation from the
// defaults below.
const OVERRIDES = {
  // ---- Java / Kotlin
  "java-keypair": { algorithm: asymFirst, citation: cite(IR8547, "Table 2 and Table 4") },
  "java-signature": { algorithm: asymFirst, use: { literal: "signature" }, citation: cite(IR8547, "Table 2") },
  "java-keyagreement": { algorithm: asymFirst, use: { literal: "key-exchange" }, citation: cite(IR8547, "Table 4") },
  "java-rsa-cipher": { citation: cite(IR8547, "Table 2 and Table 4") },
  "java-bc-classical": { algorithm: asymFirst, citation: cite(IR8547, "Table 2 and Table 4") },
  "java-jwt-lib": { algorithm: asymFirst, use: { literal: "signature" }, citation: cite(IR8547, "Table 2") },
  "java-pqc": { algorithm: pqcFirst, citation: cite(IR8547, "Table 3 and Table 5") },
  "java-short-rsa": { algorithm: { prefix: "RSA-", from: "capture", group: 1 }, citation: cite(SP131A, "Table 2") },
  // Fix: upstream read only capture 1, so "HmacMD5" was labelled SHA-1. The
  // first defined capture labels both forms correctly.
  "java-weak-sig": { algorithm: { from: "first-capture", cases: [["md5", "MD5"]], default: "SHA-1" }, citation: cite(RFC6151, "Security considerations") },
  "java-des": { algorithm: { from: "capture", group: 1, cases: [["ede|triple", "3DES"], ["rc4|arcfour", "RC4"]], default: "DES" }, citation: cite(SP131A, "Table 1") },
  "java-md5": { citation: cite(RFC6151, "Security considerations") },
  "java-sha1": { citation: cite(IR8547, "Table 8, note 4") },
  "java-ecb": { citation: cite(SP38A, "Section 6.1") },
  "java-static-iv": { citation: cite(SP38A, "Sections 6.2 and 6.5") },
  "java-aes128": { citation: cite(CNSA, "Symmetric requirements") },
  "java-sha256-sig": { citation: cite(CNSA, "Hash requirements") },
  "java-primitive": { citation: PROJECT },

  // ---- JS / TS
  "js-keypair": { algorithm: asymFirst, citation: cite(IR8547, "Table 2 and Table 4") },
  "js-ecdh": { algorithm: { from: "capture", group: 1, cases: [["ecdh", "ECDH"]], default: "DH" }, use: { literal: "key-exchange" }, citation: cite(IR8547, "Table 4") },
  "js-rsa-encrypt": { citation: cite(IR8547, "Table 2 and Table 4") },
  "js-webcrypto": { algorithm: asymFirst, use: { from: "full-match", cases: [["ECDH|X25519", "key-exchange"], ["RSA-OAEP", "unclassified"]], default: "signature" }, citation: cite(IR8547, "Table 2 and Table 4") },
  "js-elliptic": { citation: cite(IR8547, "Table 2 and Table 4") },
  "js-import-classical": { algorithm: { from: "capture", group: 1, cases: [["rsa", "RSA"], ["tweetnacl", "X25519"]], default: "EC" }, citation: cite(IR8547, "Table 2 and Table 4") },
  "js-pqc": { algorithm: pqcFirst, citation: cite(IR8547, "Table 3 and Table 5") },
  "js-md5": { citation: cite(RFC6151, "Security considerations") },
  "js-sha1": { citation: cite(IR8547, "Table 8, note 4") },
  "js-weak-cipher": { algorithm: { from: "capture", group: 1, cases: [["rc4", "RC4"], ["ede|3des", "3DES"]], default: "DES" }, citation: cite(SP131A, "Table 1") },
  "js-ecb": { citation: cite(SP38A, "Section 6.1") },
  "js-static-iv": { citation: cite(SP38A, "Sections 6.2 and 6.5") },
  "js-aes128": { citation: cite(CNSA, "Symmetric requirements") },
  "js-primitive": { citation: PROJECT },

  // ---- Python
  "py-keypair": { algorithm: asymFirst, citation: cite(IR8547, "Table 2 and Table 4") },
  "py-ecdh": { use: { literal: "key-exchange" }, citation: cite(IR8547, "Table 4") },
  "py-rsa-ops": { citation: cite(IR8547, "Table 2 and Table 4") },
  "py-import-classical": { algorithm: { from: "capture", group: 1, cases: [["ecdsa", "ECDSA"]], default: "RSA" }, citation: cite(IR8547, "Table 2 and Table 4") },
  "py-pqc": { algorithm: pqcFirst, citation: cite(IR8547, "Table 3 and Table 5") },
  "py-short-rsa": { algorithm: { prefix: "RSA-", from: "first-capture" }, citation: cite(SP131A, "Table 2") },
  "py-md5": { citation: cite(RFC6151, "Security considerations") },
  "py-sha1": { citation: cite(IR8547, "Table 8, note 4") },
  "py-weak-cipher": { algorithm: { from: "capture", group: 1, cases: [["3|triple", "3DES"], ["arc4|rc4", "RC4"]], default: "DES" }, citation: cite(SP131A, "Table 1") },
  "py-ecb": { citation: cite(SP38A, "Section 6.1") },
  "py-static-iv": { citation: cite(SP38A, "Sections 6.2 and 6.5") },
  "py-aes128": { citation: cite(CNSA, "Symmetric requirements") },
  "py-sha256-kdf": { citation: cite(CNSA, "KDF requirements") },
  "py-primitive": { citation: PROJECT },

  // ---- Go
  "go-classical": { algorithm: asymFirst, use: { from: "full-match", cases: [["\\.(?:Sign|Verify)\\w*\\(", "signature"]], default: "unclassified" }, citation: cite(IR8547, "Table 2 and Table 4") },
  "go-ecdh": { algorithm: { from: "capture", group: 1, cases: [["^(P256|P384|P521)$", "ECDH"]], default: "X25519" }, use: { literal: "key-exchange" }, citation: cite(IR8547, "Table 4") },
  "go-import-classical": { algorithm: asymFirst, citation: cite(IR8547, "Table 2 and Table 4") },
  "go-pqc": { algorithm: pqcFirst, citation: cite(IR8547, "Table 3 and Table 5") },
  "go-short-rsa": { algorithm: { prefix: "RSA-", from: "capture", group: 1 }, citation: cite(SP131A, "Table 2") },
  "go-md5": { citation: cite(RFC6151, "Security considerations") },
  "go-sha1": { citation: cite(IR8547, "Table 8, note 4") },
  "go-weak-cipher": { algorithm: { from: "capture", group: 1, cases: [["^NewTripleDESCipher$", "3DES"], ["^rc4$", "RC4"]], default: "DES" }, citation: cite(SP131A, "Table 1") },
  "go-static-iv": { citation: cite(SP38A, "Sections 6.2 and 6.5") },
  "go-primitive": { citation: PROJECT },

  // ---- C# (stretch)
  "cs-classical": { algorithm: asymFirst, use: { from: "full-match", cases: [["ECDiffieHellman", "key-exchange"], ["ECDsa|DSA", "signature"]], default: "unclassified" }, citation: cite(IR8547, "Table 2 and Table 4") },
  "cs-jwt": { algorithm: { from: "capture", group: 1, cases: [["ecdsa", "ECDSA"]], default: "RSA" }, use: { literal: "signature" }, citation: cite(IR8547, "Table 2") },
  "cs-pqc": { algorithm: pqcFirst, citation: cite(IR8547, "Table 3 and Table 5") },
  "cs-short-rsa": { algorithm: { prefix: "RSA-", from: "first-capture" }, citation: cite(SP131A, "Table 2") },
  "cs-md5": { citation: cite(RFC6151, "Security considerations") },
  "cs-sha1": { citation: cite(IR8547, "Table 8, note 4") },
  "cs-weak-cipher": { algorithm: { from: "capture", group: 1, cases: [["triple", "3DES"], ["rc2", "RC2"]], default: "DES" }, citation: cite(SP131A, "Table 1") },
  "cs-ecb": { citation: cite(SP38A, "Section 6.1") },
  "cs-static-iv": { citation: cite(SP38A, "Sections 6.2 and 6.5") },
  "cs-aes128": { citation: cite(CNSA, "Symmetric requirements") },
  "cs-primitive": { citation: PROJECT },

  // ---- Rust (stretch)
  "rs-classical": { algorithm: asymFirst, use: { from: "full-match", cases: [["signature::", "signature"], ["agreement::", "key-exchange"]], default: "unclassified" }, citation: cite(IR8547, "Table 2 and Table 4") },
  "rs-import-classical": { algorithm: { from: "capture", group: 1, map: { rsa: "RSA", p256: "ECDSA", p384: "ECDSA", ed25519_dalek: "Ed25519", x25519_dalek: "X25519" }, default: "EC" }, citation: cite(IR8547, "Table 2 and Table 4") },
  "rs-pqc": { algorithm: pqcFirst, citation: cite(IR8547, "Table 3 and Table 5") },
  "rs-short-rsa": { algorithm: { prefix: "RSA-", from: "capture", group: 1 }, citation: cite(SP131A, "Table 2") },
  "rs-md5": { citation: cite(RFC6151, "Security considerations") },
  "rs-sha1": { citation: cite(IR8547, "Table 8, note 4") },
  "rs-weak-cipher": { algorithm: { from: "capture", group: 1, cases: [["Tdes", "3DES"], ["Rc4", "RC4"]], default: "DES" }, citation: cite(SP131A, "Table 1") },
  "rs-ecb": { citation: cite(SP38A, "Section 6.1") },
  "rs-aes128": { citation: cite(CNSA, "Symmetric requirements") },
  "rs-primitive": { citation: PROJECT },

  // ---- JWT / config / TLS / SSH / IaC
  "jwt-asym-alg": { algorithm: { from: "first-capture", cases: [["^ES$", "ECDSA"], ["^eddsa$", "Ed25519"]], default: "RSA" }, use: { literal: "signature" }, citation: cite(IR8547, "Table 2") },
  "jwt-sha256": { citation: cite(CNSA, "Hash requirements") },
  "p256": { citation: cite(CNSA, "Elliptic curve requirements") },
  "tls-groups": { multi: "tls-groups", use: { literal: "key-exchange" }, citation: cite(IR8547, "Table 4") },
  "tls-ciphers-kex": { multi: "tls-ciphers-kex", use: { literal: "key-exchange" }, citation: cite(IR8547, "Table 4") },
  "tls-weak-cipher": {
    algorithm: { from: "capture", group: 1, cases: [["rc4", "RC4"], ["3des|des-cbc3", "3DES"], ["md5", "MD5"]], default: "DES" },
    citation: cite(SP131A, "Table 1"),
    // Report every weak token on the directive line, not just the first.
    multi: "weak-ciphers",
    tokenPattern: { source: "(?<![!-])\\b((?:[\\w-]*-)?(?:RC4|3DES|DES-CBC3|DES-CBC|EXP|MD5)(?:-[\\w-]*)?)\\b", flags: "i" },
  },
  "tls-pqc": { algorithm: pqcFirst, citation: cite(IR8547, "Section 4.1.2") },
  "ssh-algorithms": { multi: "ssh-algorithms", citation: cite(IR8547, "Table 2 and Table 4") },
  "ssh-weak": {
    algorithm: { from: "capture", group: 1, cases: [["hmac-md5", "MD5"], ["arcfour", "RC4"], ["3des", "3DES"], ["dss", "DSA"]], default: "SHA-1" },
    citation: cite(SP131A, "Table 1"),
    // Report every weak token on the directive line, not just the first.
    multi: "weak-ciphers",
    tokenPattern: { source: "\\b(3des-cbc|arcfour\\w*|hmac-md5[\\w@.-]*|diffie-hellman-group1-sha1|diffie-hellman-group-exchange-sha1|ssh-dss)\\b", flags: "i" },
  },
  "ssh-pqc": { algorithm: pqcFirst, citation: cite(IR8547, "Section 4.1.2") },
  "iac-key-spec": { algorithm: { from: "capture", group: 1, cases: [["^(EC|ECC|ECDSA)", "ECDSA"], ["^ED25519", "Ed25519"]], default: "RSA" }, citation: cite(IR8547, "Table 2 and Table 4") },
  "iac-pqc": { algorithm: pqcFirst, citation: cite(IR8547, "Table 3") },
  "iac-short-rsa": { algorithm: { prefix: "RSA-", from: "first-capture" }, citation: cite(SP131A, "Table 2") },
  "iac-aes128": { citation: cite(CNSA, "Symmetric requirements") },
  "iac-p256": { citation: cite(CNSA, "Elliptic curve requirements") },
};

// Default citations for rules without an override (literal-algorithm rules).
function defaultCitation(rule) {
  if (rule.severity === "quantum") return cite(IR8547, "Table 2 and Table 4");
  if (rule.severity === "pqc") return cite(IR8547, "Table 3 and Table 5");
  if (rule.severity === "info") return PROJECT;
  if (rule.weak === "broken-hash") {
    return rule.description.toLowerCase().includes("sha-1") || rule.id.endsWith("sha1")
      ? cite(IR8547, "Table 8, note 4")
      : cite(RFC6151, "Security considerations");
  }
  if (rule.weak === "broken-cipher") return cite(SP131A, "Table 1");
  if (rule.weak === "ecb-mode") return cite(SP38A, "Section 6.1");
  if (rule.weak === "short-rsa") return cite(SP131A, "Table 2");
  if (rule.weak === "static-iv") return cite(SP38A, "Sections 6.2 and 6.5");
  if (rule.weak === "cnsa-strength") return cite(CNSA, "Profile strength requirements");
  throw new Error(`no default citation for rule ${rule.id} (weak=${rule.weak})`);
}

const FILE_FOR_SURFACE = {
  java: "java-kotlin.json",
  js: "js-ts.json",
  py: "python.json",
  go: "go.json",
  csharp: "csharp.json",
  rust: "rust.json",
  any: "config.json",
  "tls-config": "config.json",
  "ssh-config": "config.json",
  iac: "config.json",
};

const SKIP_SURFACES = new Set(["ruby", "php"]); // deferred languages

// Upstream weakness kinds mapped to the PQC Grade weakness vocabulary used by
// data/standards/strength-rules.json. The upstream single "cnsa-strength" kind
// splits per rule into the specific CNSA 2.0 gap.
const WEAKNESS_MAP = {
  "broken-hash": "weak-digest-security-use",
  "broken-cipher": "legacy-cipher",
  "ecb-mode": "ecb-mode",
  "short-rsa": "short-rsa",
  "static-iv": "static-iv",
};
const CNSA_WEAKNESS = {
  "java-aes128": "aes-128",
  "js-aes128": "aes-128",
  "py-aes128": "aes-128",
  "cs-aes128": "aes-128",
  "rs-aes128": "aes-128",
  "iac-aes128": "aes-128",
  "java-sha256-sig": "sha256-in-signature",
  "jwt-sha256": "sha256-in-signature",
  "py-sha256-kdf": "sha256-in-kdf",
  p256: "p-256",
  "iac-p256": "p-256",
};

function mapWeakness(ruleId, upstreamWeak) {
  if (!upstreamWeak) return null;
  if (upstreamWeak === "cnsa-strength") {
    const mapped = CNSA_WEAKNESS[ruleId];
    if (!mapped) throw new Error(`unmapped cnsa-strength rule ${ruleId}`);
    return mapped;
  }
  const mapped = WEAKNESS_MAP[upstreamWeak];
  if (!mapped) throw new Error(`unmapped weakness ${upstreamWeak} for ${ruleId}`);
  return mapped;
}

const byFile = new Map();
for (const rule of extracted.rules) {
  if (SKIP_SURFACES.has(rule.ecosystem)) continue;
  const file = FILE_FOR_SURFACE[rule.ecosystem];
  if (!file) throw new Error(`no output file for ecosystem ${rule.ecosystem}`);
  const override = OVERRIDES[rule.id] ?? {};
  const algorithm = override.algorithm ?? rule.algorithm;
  if (algorithm.callback) throw new Error(`unmapped callback for ${rule.id}`);
  const out = {
    id: rule.id,
    surface: rule.ecosystem,
    kind: rule.kind,
    severity: rule.severity,
    ...(rule.weak ? { weakness: mapWeakness(rule.id, rule.weak) } : {}),
    pattern: {
      // The engine matches per line; the global flag would make exec stateful.
      source: rule.pattern.source,
      flags: rule.pattern.flags.replace(/g/g, ""),
    },
    algorithm,
    ...(override.use ? { use: override.use } : {}),
    ...(override.multi ? { multi: override.multi } : {}),
    ...(override.tokenPattern ? { tokenPattern: override.tokenPattern } : {}),
    ...(rule.context ? { context: rule.context } : {}),
    description: rule.description,
    citation: override.citation ?? defaultCitation(rule),
  };
  if (!byFile.has(file)) byFile.set(file, []);
  byFile.get(file).push(out);
}

// Inventory rules with their citations.
const INVENTORY_CITATIONS = {
  "inv-aes-256": cite(IR8547, "Table 6"),
  "inv-aes-192": cite(IR8547, "Table 6"),
  "inv-chacha20-poly1305": { document: "RFC 8439", section: "Section 2", edition: "June 2018", retrieved: "2026-12-15", url: "https://www.rfc-editor.org/rfc/rfc8439" },
  "inv-sha-384": cite(IR8547, "Table 8"),
  "inv-sha-512": cite(IR8547, "Table 8"),
  "inv-sha3": cite(IR8547, "Table 8"),
  "inv-hmac": { document: "RFC 2104", section: "Section 1", edition: "February 1997", retrieved: "2026-12-15", url: "https://www.rfc-editor.org/rfc/rfc2104" },
  "inv-hkdf": { document: "RFC 5869", section: "Section 2", edition: "May 2010", retrieved: "2026-12-15", url: "https://www.rfc-editor.org/rfc/rfc5869" },
  "inv-pbkdf2": { document: "RFC 8018", section: "Section 5.2", edition: "January 2017", retrieved: "2026-12-15", url: "https://www.rfc-editor.org/rfc/rfc8018" },
  "inv-argon2": { document: "RFC 9106", section: "Section 4", edition: "September 2021", retrieved: "2026-12-15", url: "https://www.rfc-editor.org/rfc/rfc9106" },
  "inv-scrypt": PROJECT,
  "inv-bcrypt": PROJECT,
};

const inventory = extracted.inventory.map((r) => ({
  id: r.id,
  algorithm: r.algorithm,
  primitive: r.primitive,
  ...(r.key_bits ? { key_bits: r.key_bits } : {}),
  pattern: { source: r.pattern.source, flags: r.pattern.flags.replace(/g/g, "") },
  description: `inventory-only: ${r.algorithm}`,
  citation: INVENTORY_CITATIONS[r.id],
}));

mkdirSync(OUT, { recursive: true });
for (const [file, rules] of byFile) {
  const surface = file === "config.json" ? "mixed" : file.replace(".json", "");
  writeFileSync(
    join(OUT, file),
    JSON.stringify(
      {
        description: `PQC Grade detection rules for the ${surface} surface. Ported from the upstream rule pack ${extracted.engine.rulePackVersion} with citations added per row; patterns are unchanged except that the global flag is dropped (the engine matches per line). See THIRD_PARTY.md.`,
        rules,
      },
      null,
      2,
    ),
  );
  console.log(`${file}: ${rules.length} rules`);
}
writeFileSync(
  join(OUT, "inventory.json"),
  JSON.stringify(
    {
      description:
        "Inventory-only rules: strong primitives the pack does not grade. A match feeds the inventory and the CBOM; it never enters an exposure, strength or agility count, grade, status, suppression or evidence ordering.",
      rules: inventory,
    },
    null,
    2,
  ),
);
console.log(`inventory.json: ${inventory.length} rules`);

// Engine constants: extracted regexes (with flags) plus hand-written declaration shapes.
const engine = {
  description:
    "Engine-level detection constants (ported from the upstream rule pack). Patterns are data; the extractor applies them.",
  ruleDataVersion: `pqcgrade-rules-1 (derived from upstream rule pack ${extracted.engine.rulePackVersion})`,
  limits: { lineMaxLength: 2000, contextWindow: 2, enclosingDeclLookback: 20 },
  securityContext: extracted.engine.securityContext,
  nonSecurityContext: extracted.engine.nonSecurityContext,
  rsaNear: extracted.engine.rsaNear,
  hybridCodeSource: extracted.engine.hybridCodeSource,
  hybridGroup: extracted.engine.hybridGroup,
  hybridKexComponents: extracted.engine.hybridKexComponents,
  hybridLineExempt: extracted.engine.hybridLineExempt,
  configSelected: extracted.engine.configSelected,
  cbomFile: extracted.engine.cbomFile,
  cbomContent: extracted.engine.cbomContent,
  notAName: ["if", "for", "while", "switch", "catch", "return", "new", "function", "using", "lock", "foreach"],
  declarations: {
    go: ["^\\s*func\\s+(?:\\([^)]*\\)\\s*)?(\\w+)\\s*[(\\[]"],
    py: ["^\\s*(?:async\\s+)?def\\s+(\\w+)\\s*\\("],
    js: [
      "^\\s*(?:export\\s+)?(?:default\\s+)?(?:async\\s+)?function\\s*\\*?\\s*(\\w+)\\s*\\(",
      "^\\s*(?:export\\s+)?(?:const|let|var)\\s+(\\w+)\\s*=\\s*(?:async\\s*)?(?:\\([^)]*\\)|\\w+)\\s*=>",
      "^\\s*(?:(?:public|private|protected|static|async)\\s+)*(\\w+)\\s*\\([^)]*\\)\\s*\\{\\s*$",
    ],
    java: [
      "^\\s*(?:(?:public|private|protected|internal|static|final|async|override|virtual|abstract|synchronized|suspend|open)\\s+)+(?:[\\w<>\\[\\],.?]+\\s+)+(\\w+)\\s*\\(",
      "^\\s*fun\\s+(?:<[^>]*>\\s*)?(?:[\\w.]+\\.)?(\\w+)\\s*\\(",
    ],
    csharp: [
      "^\\s*(?:(?:public|private|protected|internal|static|final|async|override|virtual|abstract|synchronized|suspend|open)\\s+)+(?:[\\w<>\\[\\],.?]+\\s+)+(\\w+)\\s*\\(",
    ],
    rust: ["^\\s*(?:pub(?:\\([^)]*\\))?\\s+)?(?:async\\s+)?(?:unsafe\\s+)?fn\\s+(\\w+)"],
  },
  commentPrefixes: {
    default: ["//", "/*", "*"],
    py: ["#", ";"],
    ruby: ["#", ";"],
    "tls-config": ["#", ";"],
    "ssh-config": ["#", ";"],
    config: ["#", ";"],
    iac: ["#", "//", "/*", "*"],
    php: ["//", "#", "/*", "*"],
    csharp: ["//", "/*", "*", "'"],
    delphi: ["//", "{", "(*"],
  },
};
writeFileSync(join(OUT, "engine.json"), JSON.stringify(engine, null, 2));
console.log("engine.json written");