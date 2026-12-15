// SPDX-License-Identifier: Apache-2.0
// Task 6.8: every example in docs/grading.md is covered here. Each test
// re-derives the documented example and asserts the documented outcome.

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  exposureGrade,
  strengthGrade,
  agilityGrade,
  deriveVerdict,
  computeScore,
  evaluateVerdictGate,
  evaluateScan,
} from "../src/lib/evaluate/index.js";
import { extractFromText } from "../src/lib/extract/engine.js";
import { loadStandards } from "../src/lib/standards.js";
import {
  NOT_EXAMINED_SURFACES,
  type AgilityAssessment,
  type Coverage,
  type Finding,
  type LibraryEntry,
} from "../src/types.js";

const standards = loadStandards();

function finding(overrides: Partial<Finding> & { algorithm: string }): Finding {
  return {
    id: `${overrides.rule ?? "rule"}|${overrides.file ?? "f"}|${overrides.line ?? 1}|${overrides.algorithm}`,
    rule: overrides.rule ?? "test-rule",
    kind: overrides.kind ?? "call-site",
    algorithm: overrides.algorithm,
    use: overrides.use ?? "unclassified",
    family: overrides.family ?? "classical-asymmetric",
    file: overrides.file ?? "src/x.ts",
    line: overrides.line ?? 1,
    pathClass: overrides.pathClass ?? { value: "core", basis: "estimated" },
    basis: overrides.basis ?? "estimated",
    ...(overrides.severity ? { severity: overrides.severity } : {}),
    ...(overrides.weakness ? { weakness: overrides.weakness } : {}),
    ...(overrides.paramSet ? { paramSet: overrides.paramSet } : {}),
    ...(overrides.token ? { token: overrides.token } : {}),
    ...(overrides.stdClass ? { stdClass: overrides.stdClass } : {}),
    citation: {
      document: "NIST IR 8547",
      section: "Table 2",
      edition: "October 2026",
      retrieved: "2026-12-15",
    },
  };
}

function coverage(overrides: Partial<Coverage> = {}): Coverage {
  return {
    filesTotal: 10,
    filesScanned: 10,
    skipped: [],
    scopeLimited: false,
    unreadCandidates: 0,
    detectedLanguages: [{ language: "js", fileCount: 10 }],
    uncoveredLanguages: [],
    notExamined: [...NOT_EXAMINED_SURFACES],
    ...overrides,
  };
}

function agilityAssessment(overrides: Partial<AgilityAssessment> = {}): AgilityAssessment {
  return {
    callSiteFiles: 0,
    coreCallSiteFiles: 0,
    configSelectedAlgorithms: false,
    configEvidence: [],
    libraryPaths: [],
    cbomPresent: false,
    cbomFiles: [],
    ...overrides,
  };
}

const rsa = (pathClass: Finding["pathClass"]["value"] = "core"): Finding =>
  finding({ algorithm: "RSA", pathClass: { value: pathClass, basis: "estimated" } });

const mlKem = (set: "ML-KEM-768" | "ML-KEM-1024"): Finding =>
  finding({
    algorithm: "ML-KEM",
    family: "pqc-kem",
    kind: "pqc-use",
    paramSet: set,
    token: set.toLowerCase(),
    stdClass: "fips",
  });

function evaluate(
  findings: Finding[],
  opts: {
    profile?: "nist" | "cnsa2";
    coverage?: Coverage;
    libraries?: LibraryEntry[];
    agility?: AgilityAssessment;
    requestScore?: boolean;
  } = {},
) {
  return evaluateScan({
    findings,
    coverage: opts.coverage ?? coverage(),
    libraries: opts.libraries ?? [],
    agility: opts.agility ?? agilityAssessment({ callSiteFiles: 2, coreCallSiteFiles: 1 }),
    hybridCredits: [],
    profile: opts.profile ?? "nist",
    standards,
    scoring: standards.scoring,
    requestScore: opts.requestScore ?? false,
  });
}

// --- SEC-11 examples -------------------------------------------------------

test("E1: core RSA keygen, no PQC anywhere → exposure 0", () => {
  assert.equal(exposureGrade({ findings: [rsa()], scopeLimited: false, filesScanned: 5, filesTotal: 5 }), 0);
});

test("E2: core RSA + ML-KEM-768 (nist) → exposure 1", () => {
  assert.equal(
    exposureGrade({ findings: [rsa(), mlKem("ML-KEM-768")], scopeLimited: false, filesScanned: 5, filesTotal: 5 }),
    1,
  );
});

test("E3: RSA only under tests/ → exposure 3 (discounted-only does not lower)", () => {
  assert.equal(
    exposureGrade({ findings: [rsa("test")], scopeLimited: false, filesScanned: 5, filesTotal: 5 }),
    3,
  );
});

test("E4: no classical use but a counted file went unread → exposure 2, never 3", () => {
  const grade = exposureGrade({ findings: [], scopeLimited: true, filesScanned: 3, filesTotal: 8 });
  assert.equal(grade, 2);
  assert.notEqual(grade, 3);
});

// --- SEC-12 examples --------------------------------------------------------

test("E7: core AES-128 — nist: no yellow and no grade; cnsa2: yellow and grade 1", () => {
  const aes = finding({
    algorithm: "AES-128",
    family: "block-cipher",
    severity: "yellow",
    weakness: "aes-128",
  });
  const nist = strengthGrade({ findings: [aes], profile: "nist", uncoveredLanguages: [], scopeLimited: false });
  assert.equal(nist.yellow, 0);
  assert.equal(nist.grade, null);
  const cnsa = strengthGrade({ findings: [aes], profile: "cnsa2", uncoveredLanguages: [], scopeLimited: false });
  assert.equal(cnsa.yellow, 1);
  assert.equal(cnsa.grade, 1);
});

test("E8: MD5 hashing a password is Red under both profiles; a cache-key MD5 is suppressed", () => {
  const md5 = finding({
    algorithm: "MD5",
    family: "hash",
    severity: "red",
    weakness: "weak-digest-security-use",
  });
  for (const profile of ["nist", "cnsa2"] as const) {
    assert.equal(strengthGrade({ findings: [md5], profile, uncoveredLanguages: [], scopeLimited: false }).red, 1);
  }
  // Engine-level: security context fires, cache-key context suppresses.
  const fired = extractFromText({
    path: "app/auth/login.py",
    pathClass: "core",
    surface: "py",
    text: "import hashlib\n\ndef login(password):\n    return hashlib.md5(password.encode()).hexdigest()\n",
  });
  assert.ok(fired.findings.some((f) => f.severity === "red" && f.algorithm === "MD5"));
  const suppressed = extractFromText({
    path: "src/cache/etag.py",
    pathClass: "non-core",
    surface: "py",
    text: "import hashlib\n\ndef make_etag(body):\n    cache_key = hashlib.md5(body).hexdigest()\n    return cache_key\n",
  });
  assert.equal(suppressed.findings.length, 0);
  assert.equal(suppressed.suppressed.length, 1);
});

// --- SEC-13 examples --------------------------------------------------------

test("E13: 2 call-site files, configuration-selected, every library ready → agility 3", () => {
  const grade = agilityGrade({
    agility: agilityAssessment({
      callSiteFiles: 2,
      coreCallSiteFiles: 1,
      configSelectedAlgorithms: true,
      libraryPaths: [{ name: "circl", pqcPath: "ready" }],
    }),
    libraries: [{ ecosystem: "go", name: "circl", crypto: true, kind: "library", pqcPath: "ready" }],
    filesScanned: 5,
    filesTotal: 5,
  });
  assert.equal(grade, 3);
});

test("E14: 7 call-site files (2 core), a library with PQC path none → agility 0", () => {
  const grade = agilityGrade({
    agility: agilityAssessment({
      callSiteFiles: 7,
      coreCallSiteFiles: 2,
      libraryPaths: [{ name: "tweetnacl", pqcPath: "none" }],
    }),
    libraries: [{ ecosystem: "npm", name: "tweetnacl", crypto: true, kind: "library", pqcPath: "none" }],
    filesScanned: 9,
    filesTotal: 9,
  });
  assert.equal(grade, 0);
});

// --- Verdict examples -------------------------------------------------------

test("E5: ML-KEM-1024 only, CNSA 2.0, full coverage → quantum-safe", () => {
  const out = evaluate([mlKem("ML-KEM-1024")], {
    profile: "cnsa2",
    agility: agilityAssessment({
      callSiteFiles: 2,
      configSelectedAlgorithms: true,
      libraryPaths: [{ name: "circl", pqcPath: "ready" }],
    }),
    libraries: [{ ecosystem: "go", name: "circl", crypto: true, kind: "library", pqcPath: "ready" }],
  });
  assert.equal(out.verdict.verdict, "quantum-safe");
});

test("E6: ML-KEM-768 only, CNSA 2.0 → at most in-transition, reason includes strength-gap", () => {
  const out = evaluate([mlKem("ML-KEM-768")], { profile: "cnsa2" });
  assert.equal(out.verdict.verdict, "in-transition");
  assert.match(out.verdict.reason ?? "", /strength-gap/);
});

test("E9: quantum-safe-qualifying findings + uncovered C++ → in-transition coverage-gap", () => {
  const out = evaluate([mlKem("ML-KEM-1024")], {
    profile: "cnsa2",
    coverage: coverage({
      detectedLanguages: [{ language: "js", fileCount: 8 }, { language: "cpp", fileCount: 2 }],
      uncoveredLanguages: [{ language: "cpp", fileCount: 2 }],
    }),
    agility: agilityAssessment({
      callSiteFiles: 2,
      configSelectedAlgorithms: true,
      libraryPaths: [{ name: "circl", pqcPath: "ready" }],
    }),
    libraries: [{ ecosystem: "go", name: "circl", crypto: true, kind: "library", pqcPath: "ready" }],
  });
  assert.equal(out.verdict.verdict, "in-transition");
  assert.match(out.verdict.reason ?? "", /coverage-gap/);
});

test("E11: every detected language uncovered → insufficient-data", () => {
  const out = evaluate([], {
    coverage: coverage({
      detectedLanguages: [{ language: "cpp", fileCount: 3 }],
      uncoveredLanguages: [{ language: "cpp", fileCount: 3 }],
    }),
  });
  assert.equal(out.verdict.verdict, "insufficient-data");
  assert.equal(out.verdict.ranked, false);
});

// --- Score example ----------------------------------------------------------

test("E10: exposure 0, agility 3 (nist) → uncapped 50, capped to 40", () => {
  const score = computeScore({
    profile: "nist",
    exposure: 0,
    agility: 3,
    strengthGrade: null,
    scoring: standards.scoring,
    verdictRanked: true,
  });
  assert.equal(score?.uncapped, 50);
  assert.equal(score?.capped, true);
  assert.equal(score?.value, 40);
  assert.equal(score?.cap?.constant, 40);
});

// --- Gate example -----------------------------------------------------------

test("E12: unranked verdict + minimum gate → pass with warning; strict → trip", () => {
  const pass = evaluateVerdictGate("insufficient-data", false, { minVerdict: "in-transition" });
  assert.equal(pass.tripped, false);
  assert.ok(pass.warning);
  const strict = evaluateVerdictGate("insufficient-data", false, { minVerdict: "in-transition", strict: true });
  assert.equal(strict.tripped, true);
});

// --- Profile semantics ------------------------------------------------------

test("profiles: the same scan under both profiles keeps the inventory identical", () => {
  const findings = [rsa(), mlKem("ML-KEM-768")];
  const nist = evaluate(findings, { profile: "nist" });
  const cnsa = evaluate(findings, { profile: "cnsa2" });
  // The inventory structure (entries, counts, parameter sets) is identical;
  // only the profile-dependent statuses may differ.
  const strip = (inv: typeof nist.inventory) =>
    inv.map(({ status: _status, ...rest }) => rest);
  assert.deepEqual(strip(nist.inventory), strip(cnsa.inventory), "inventory identical across profiles");
  // The ML-KEM status text is profile-dependent.
  const nistKem = nist.inventory.find((e) => e.algorithm === "ML-KEM");
  const cnsaKem = cnsa.inventory.find((e) => e.algorithm === "ML-KEM");
  assert.notEqual(nistKem?.status?.status, cnsaKem?.status?.status, "statuses differ by profile");

  // A scenario where the verdicts genuinely differ: ML-KEM-768 only is
  // quantum-safe under nist but in-transition under cnsa2 (below Category 5).
  const safeNist = evaluate([mlKem("ML-KEM-768")], { profile: "nist" });
  const safeCnsa = evaluate([mlKem("ML-KEM-768")], { profile: "cnsa2" });
  assert.equal(safeNist.verdict.verdict, "quantum-safe");
  assert.equal(safeCnsa.verdict.verdict, "in-transition");
});

test("verdict: no-crypto-in-source is worded as none found in scanned source", () => {
  const out = evaluate([], { coverage: coverage({ filesTotal: 5, filesScanned: 5 }) });
  assert.equal(out.verdict.verdict, "no-crypto-in-source");
  assert.equal(out.verdict.ranked, false);
});

// Derive verdicts directly for the precedence examples not covered above.
test("verdict precedence: not-started and migration-owed split", () => {
  const worst = deriveVerdict({
    profile: "nist",
    findings: [rsa()],
    exposure: 0,
    agility: 1,
    strengthGrade: null,
    coverage: coverage(),
    libraries: [],
    hybridCredits: [],
  });
  assert.equal(worst.verdict, "not-started");
  const other = deriveVerdict({
    profile: "nist",
    findings: [rsa("non-core")],
    exposure: 2,
    agility: 2,
    strengthGrade: null,
    coverage: coverage(),
    libraries: [],
    hybridCredits: [],
  });
  assert.equal(other.verdict, "migration-owed");
});