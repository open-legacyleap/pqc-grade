// SPDX-License-Identifier: Apache-2.0
// Tasks 6.1-6.7: grades, profile evaluation, verdict precedence, score and
// gates. Table-driven cases follow the pqc-readiness-verdict spec scenarios.

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  exposureGrade,
  strengthGrade,
  agilityGrade,
  buildInventory,
  standardUnderProfile,
  deriveVerdict,
  computeScore,
  evaluateVerdictGate,
  evaluateSeverityGate,
  evaluateScan,
} from "../src/lib/evaluate/index.js";
import { loadStandards } from "../src/lib/standards.js";
import {
  NOT_EXAMINED_SURFACES,
  type AgilityAssessment,
  type Coverage,
  type Finding,
  type LibraryEntry,
  type Profile,
} from "../src/types.js";

const standards = loadStandards();

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function finding(overrides: Partial<Finding> & { algorithm: string }): Finding {
  return {
    id: overrides.id ?? `${overrides.rule ?? "rule"}|${overrides.file ?? "f"}|${overrides.line ?? 1}`,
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
    citation: overrides.citation ?? {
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

function library(name: string, pqcPath: LibraryEntry["pqcPath"], kind: LibraryEntry["kind"] = "library"): LibraryEntry {
  return { ecosystem: "npm", name, crypto: true, kind, pqcPath };
}

const classical = (pathClass: Finding["pathClass"]["value"] = "core"): Finding =>
  finding({ algorithm: "RSA", family: "classical-asymmetric", pathClass: { value: pathClass, basis: "estimated" } });

const pqcKem768 = (): Finding =>
  finding({
    algorithm: "ML-KEM",
    family: "pqc-kem",
    kind: "pqc-use",
    paramSet: "ML-KEM-768",
    token: "ml-kem-768",
    stdClass: "fips",
  });

const pqcKem1024 = (): Finding =>
  finding({
    algorithm: "ML-KEM",
    family: "pqc-kem",
    kind: "pqc-use",
    paramSet: "ML-KEM-1024",
    token: "ml-kem-1024",
    stdClass: "fips",
  });

// ---------------------------------------------------------------------------
// 6.1 SEC-11 exposure grade
// ---------------------------------------------------------------------------

test("SEC-11: every grade, table-driven", () => {
  // Grade 3: none counted, walk complete.
  assert.equal(exposureGrade({ findings: [], scopeLimited: false, filesScanned: 5, filesTotal: 5 }), 3);
  // Grade 2: non-core counted use only.
  assert.equal(
    exposureGrade({ findings: [classical("non-core")], scopeLimited: false, filesScanned: 5, filesTotal: 5 }),
    2,
  );
  // Grade 2: none counted with an incomplete walk.
  assert.equal(
    exposureGrade({ findings: [], scopeLimited: true, filesScanned: 3, filesTotal: 5 }),
    2,
  );
  // Grade 1: core use with PQC adoption.
  assert.equal(
    exposureGrade({ findings: [classical(), pqcKem768()], scopeLimited: false, filesScanned: 5, filesTotal: 5 }),
    1,
  );
  // Grade 0: core use with no PQC adoption.
  assert.equal(exposureGrade({ findings: [classical()], scopeLimited: false, filesScanned: 5, filesTotal: 5 }), 0);
  // Discounted-only use does not lower the grade.
  assert.equal(
    exposureGrade({
      findings: [classical("test"), classical("fixture"), classical("vendored"), classical("example")],
      scopeLimited: false,
      filesScanned: 5,
      filesTotal: 5,
    }),
    3,
  );
  // Incomplete walk caps at 2 even with no classical use found.
  assert.equal(
    exposureGrade({ findings: [], scopeLimited: true, filesScanned: 2, filesTotal: 9 }),
    2,
  );
  // Unavailable when nothing was scanned although candidates existed.
  assert.equal(exposureGrade({ findings: [], scopeLimited: true, filesScanned: 0, filesTotal: 4 }), null);
  // A truly empty tree is grade 3, not unavailable.
  assert.equal(exposureGrade({ findings: [], scopeLimited: false, filesScanned: 0, filesTotal: 0 }), 3);
});

// ---------------------------------------------------------------------------
// 6.2 SEC-12 strength
// ---------------------------------------------------------------------------

const aes128 = (pathClass: Finding["pathClass"]["value"] = "core"): Finding =>
  finding({
    algorithm: "AES-128",
    family: "block-cipher",
    severity: "yellow",
    weakness: "aes-128",
    pathClass: { value: pathClass, basis: "estimated" },
  });

const md5 = (): Finding =>
  finding({
    algorithm: "MD5",
    family: "hash",
    severity: "red",
    weakness: "weak-digest-security-use",
  });

test("SEC-12: AES-128 differs between nist and cnsa2", () => {
  const nist = strengthGrade({ findings: [aes128()], profile: "nist", uncoveredLanguages: [], scopeLimited: false });
  assert.equal(nist.grade, null, "no strength grade under nist");
  assert.equal(nist.yellow, 0, "yellow findings do not join the nist verdict");
  assert.equal(nist.red, 0);

  const cnsa = strengthGrade({ findings: [aes128()], profile: "cnsa2", uncoveredLanguages: [], scopeLimited: false });
  assert.equal(cnsa.grade, 1, "core AES-128 is a strength gap");
  assert.equal(cnsa.yellow, 1);
});

test("SEC-12: red findings are reported under every profile", () => {
  for (const profile of ["nist", "cnsa2"] as const) {
    const result = strengthGrade({ findings: [md5()], profile, uncoveredLanguages: [], scopeLimited: false });
    assert.equal(result.red, 1, `red must be reported under ${profile}`);
  }
});

test("SEC-12: strength grade reflects core vs non-core gaps", () => {
  assert.equal(
    strengthGrade({ findings: [aes128("non-core")], profile: "cnsa2", uncoveredLanguages: [], scopeLimited: false }).grade,
    2,
    "non-core yellow only → 2",
  );
  assert.equal(
    strengthGrade({ findings: [aes128("test")], profile: "cnsa2", uncoveredLanguages: [], scopeLimited: false }).grade,
    3,
    "discounted yellow only → 3",
  );
  assert.equal(
    strengthGrade({ findings: [], profile: "cnsa2", uncoveredLanguages: [], scopeLimited: false }).grade,
    3,
    "no findings, full coverage → 3",
  );
  assert.equal(
    strengthGrade({ findings: [], profile: "cnsa2", uncoveredLanguages: ["cpp"], scopeLimited: false }).grade,
    null,
    "uncovered detected language → grade unavailable",
  );
});

test("SEC-12: below-Category-5 PQC counts as a strength gap under cnsa2", () => {
  const result = strengthGrade({
    findings: [pqcKem768()],
    profile: "cnsa2",
    uncoveredLanguages: [],
    scopeLimited: false,
  });
  assert.equal(result.grade, 1, "core ML-KEM-768 is below Category 5");
  const nist = strengthGrade({ findings: [pqcKem768()], profile: "nist", uncoveredLanguages: [], scopeLimited: false });
  assert.equal(nist.grade, null);
});

// ---------------------------------------------------------------------------
// 6.3 SEC-13 agility grade
// ---------------------------------------------------------------------------

test("SEC-13: centralized, configurable, ready → 3", () => {
  const grade = agilityGrade({
    agility: agilityAssessment({
      callSiteFiles: 2,
      coreCallSiteFiles: 1,
      configSelectedAlgorithms: true,
      libraryPaths: [{ name: "circl", pqcPath: "ready" }],
    }),
    libraries: [library("circl", "ready")],
    filesScanned: 5,
    filesTotal: 5,
  });
  assert.equal(grade, 3);
});

test("SEC-13: scattered with no library path → 0", () => {
  const grade = agilityGrade({
    agility: agilityAssessment({
      callSiteFiles: 7,
      coreCallSiteFiles: 2,
      configSelectedAlgorithms: false,
      libraryPaths: [{ name: "tweetnacl", pqcPath: "none" }],
    }),
    libraries: [library("tweetnacl", "none")],
    filesScanned: 9,
    filesTotal: 9,
  });
  assert.equal(grade, 0);
});

test("SEC-13: unknown library is never ready", () => {
  const grade = agilityGrade({
    agility: agilityAssessment({
      callSiteFiles: 1,
      coreCallSiteFiles: 1,
      configSelectedAlgorithms: true,
      libraryPaths: [{ name: "unlisted", pqcPath: "unknown" }],
    }),
    libraries: [library("unlisted", "unknown")],
    filesScanned: 5,
    filesTotal: 5,
  });
  assert.ok(grade !== 3, "an unknown library blocks the top grade");
});

test("SEC-13: not demonstrable from absence scores at most 2", () => {
  const grade = agilityGrade({
    agility: agilityAssessment({ callSiteFiles: 0, libraryPaths: [] }),
    libraries: [],
    filesScanned: 5,
    filesTotal: 5,
  });
  assert.ok(grade !== null && grade <= 2, "no call sites and no libraries → at most 2");
});

test("SEC-13: middle cases score 1 or 2", () => {
  const two = agilityGrade({
    agility: agilityAssessment({ callSiteFiles: 2, configSelectedAlgorithms: true }),
    libraries: [library("tweetnacl", "none")],
    filesScanned: 5,
    filesTotal: 5,
  });
  assert.equal(two, 2, "centralized + configurable, library not ready → 2");
  const one = agilityGrade({
    agility: agilityAssessment({ callSiteFiles: 4, configSelectedAlgorithms: false }),
    libraries: [library("tweetnacl", "none")],
    filesScanned: 5,
    filesTotal: 5,
  });
  assert.equal(one, 1, "scattered-ish, no signals → 1");
});

// ---------------------------------------------------------------------------
// 6.4 Profile evaluation: Category 5 and inventory
// ---------------------------------------------------------------------------

test("profile: ML-KEM-768 versus ML-KEM-1024 under cnsa2", () => {
  assert.equal(standardUnderProfile("cnsa2", pqcKem768()), false, "ML-KEM-768 is below Category 5");
  assert.equal(standardUnderProfile("cnsa2", pqcKem1024()), true, "ML-KEM-1024 is Category 5");
  assert.equal(standardUnderProfile("nist", pqcKem768()), true, "ML-KEM-768 is standard under nist");
  // No visible parameter set is not assumed standard under cnsa2.
  const noSet = finding({ algorithm: "ML-KEM", family: "pqc-kem", kind: "pqc-use", token: "ml-kem", stdClass: "fips" });
  assert.equal(standardUnderProfile("cnsa2", noSet), false);
  // Draft Kyber is non-standard under both profiles.
  const kyber = finding({ algorithm: "ML-KEM", family: "pqc-kem", kind: "pqc-use", token: "kyber768", stdClass: "non-standard" });
  assert.equal(standardUnderProfile("nist", kyber), false);
  assert.equal(standardUnderProfile("cnsa2", kyber), false);
});

test("inventory: statuses come from the cited standards data", () => {
  const inventory = buildInventory([classical(), pqcKem768(), aes128()], "nist", standards);
  const rsa = inventory.find((e) => e.algorithm === "RSA");
  assert.ok(rsa?.status, "RSA must carry a status under nist");
  assert.equal(rsa?.status?.citation.document, "NIST IR 8547");
  assert.equal(rsa?.quantumVulnerable, true);
  const kem = inventory.find((e) => e.algorithm === "ML-KEM");
  assert.equal(kem?.paramSet, "ML-KEM-768", "PQC entries are per parameter set");
  assert.equal(kem?.standardClass, "FIPS 203");
});

test("inventory: an algorithm without a status row says so", () => {
  const inventory = buildInventory([finding({ algorithm: "Mystery-Algo", family: "other" })], "nist", standards);
  const entry = inventory.find((e) => e.algorithm === "Mystery-Algo");
  assert.equal(entry?.statusNote, "no status recorded for this algorithm under the profile");
  assert.equal(entry?.status, undefined);
});

test("inventory: hybrid-component credits are not inventory uses", () => {
  const credited = finding({
    algorithm: "X25519",
    family: "hybrid",
    kind: "hybrid-component",
  });
  const inventory = buildInventory([credited], "nist", standards);
  assert.equal(inventory.some((e) => e.algorithm === "X25519"), false);
});

// ---------------------------------------------------------------------------
// 6.5 Verdict precedence and quantum-safe withholding
// ---------------------------------------------------------------------------

function verdictFor(
  findings: Finding[],
  overrides: { profile?: Profile; coverage?: Coverage; libraries?: LibraryEntry[]; agility?: AgilityAssessment } = {},
) {
  const profile = overrides.profile ?? "nist";
  const cov = overrides.coverage ?? coverage();
  const libs = overrides.libraries ?? [];
  const agg = overrides.agility ?? agilityAssessment({ callSiteFiles: 2, coreCallSiteFiles: 1 });
  const exposure = exposureGrade({ findings, scopeLimited: cov.scopeLimited, filesScanned: cov.filesScanned, filesTotal: cov.filesTotal });
  const strength = strengthGrade({ findings, profile, uncoveredLanguages: cov.uncoveredLanguages.map((u) => u.language), scopeLimited: cov.scopeLimited });
  const agility = agilityGrade({ agility: agg, libraries: libs, filesScanned: cov.filesScanned, filesTotal: cov.filesTotal });
  return deriveVerdict({
    profile,
    findings,
    exposure,
    agility,
    strengthGrade: strength.grade,
    coverage: cov,
    libraries: libs,
    hybridCredits: [],
  });
}

test("verdict: insufficient-data takes precedence", () => {
  // Every detected language uncovered.
  const v = verdictFor([], {
    coverage: coverage({
      detectedLanguages: [{ language: "cpp", fileCount: 3 }],
      uncoveredLanguages: [{ language: "cpp", fileCount: 3 }],
    }),
  });
  assert.equal(v.verdict, "insufficient-data");
  assert.equal(v.ranked, false);
  // A grade unavailable.
  const v2 = verdictFor([], { coverage: coverage({ filesScanned: 0, filesTotal: 4, scopeLimited: true, unreadCandidates: 4 }) });
  assert.equal(v2.verdict, "insufficient-data");
});

test("verdict: nothing PQC-relevant found", () => {
  const v = verdictFor([], { coverage: coverage({ filesTotal: 5, filesScanned: 5 }) });
  assert.equal(v.verdict, "no-crypto-in-source");
  assert.equal(v.ranked, false);
  // Under cnsa2 a strength gap makes it migration-owed.
  const v2 = verdictFor([aes128()], { profile: "cnsa2" });
  assert.equal(v2.verdict, "migration-owed");
});

test("verdict: PQC adopted but classical remains → in-transition", () => {
  const v = verdictFor([classical(), pqcKem1024()]);
  assert.equal(v.verdict, "in-transition");
  assert.equal(v.ranked, true);
});

test("verdict: classical only, worst case → not-started", () => {
  const v = verdictFor([classical()], {
    agility: agilityAssessment({ callSiteFiles: 4, coreCallSiteFiles: 2, libraryPaths: [{ name: "tweetnacl", pqcPath: "none" }] }),
    libraries: [library("tweetnacl", "none")],
  });
  assert.equal(v.verdict, "not-started");
});

test("verdict: classical only, otherwise → migration-owed", () => {
  const v = verdictFor([classical("non-core")], {
    agility: agilityAssessment({ callSiteFiles: 2, coreCallSiteFiles: 0, configSelectedAlgorithms: true, libraryPaths: [{ name: "circl", pqcPath: "ready" }] }),
    libraries: [library("circl", "ready")],
  });
  assert.equal(v.verdict, "migration-owed");
});

test("verdict: quantum-safe is the high bar", () => {
  // Exposure 3 (no classical), standard PQC, no strength gap, no coverage gaps.
  const v = verdictFor([pqcKem1024()], {
    profile: "cnsa2",
    agility: agilityAssessment({ callSiteFiles: 2, coreCallSiteFiles: 0, configSelectedAlgorithms: true, libraryPaths: [{ name: "circl", pqcPath: "ready" }] }),
    libraries: [library("circl", "ready")],
  });
  assert.equal(v.verdict, "quantum-safe");
  assert.equal(v.confidence, "medium");
});

test("verdict: quantum-safe withheld on an uncovered language → in-transition coverage-gap", () => {
  const v = verdictFor([pqcKem1024()], {
    profile: "cnsa2",
    coverage: coverage({
      detectedLanguages: [{ language: "js", fileCount: 8 }, { language: "cpp", fileCount: 2 }],
      uncoveredLanguages: [{ language: "cpp", fileCount: 2 }],
    }),
    agility: agilityAssessment({ callSiteFiles: 2, configSelectedAlgorithms: true, libraryPaths: [{ name: "circl", pqcPath: "ready" }] }),
    libraries: [library("circl", "ready")],
  });
  assert.equal(v.verdict, "in-transition");
  assert.match(v.reason ?? "", /coverage-gap/);
});

test("verdict: non-standard PQC is at most in-transition", () => {
  const kyber = finding({ algorithm: "ML-KEM", family: "pqc-kem", kind: "pqc-use", token: "kyber768", stdClass: "non-standard" });
  const v = verdictFor([kyber], {
    agility: agilityAssessment({ callSiteFiles: 1, configSelectedAlgorithms: true }),
    libraries: [],
  });
  assert.ok(v.verdict === "in-transition" || v.verdict === "migration-owed" || v.verdict === "not-started");
  assert.equal(v.verdict, "in-transition");
  assert.match(v.reason ?? "", /non-standard-pqc/);
});

test("verdict: confidence ceiling — unresolved library or scope limit → low", () => {
  const v = verdictFor([classical()], {
    libraries: [library("unlisted", "unknown")],
    agility: agilityAssessment({ callSiteFiles: 2, coreCallSiteFiles: 1 }),
  });
  assert.equal(v.confidence, "low");
  const v2 = verdictFor([classical()], { coverage: coverage({ scopeLimited: true, filesScanned: 4, filesTotal: 8, unreadCandidates: 4 }) });
  assert.equal(v2.confidence, "low");
  assert.notEqual(v2.confidence, "high", "confidence is never high");
});

test("verdict: basis is estimated unless derived solely from measured facts", () => {
  const measured = finding({ algorithm: "RSA", family: "classical-asymmetric", basis: "measured", kind: "key-material" });
  const v = verdictFor([measured], { agility: agilityAssessment({ callSiteFiles: 0 }) });
  assert.equal(v.basis, "measured");
  const v2 = verdictFor([classical()]);
  assert.equal(v2.basis, "estimated");
});

// ---------------------------------------------------------------------------
// 6.6 Optional estimated score
// ---------------------------------------------------------------------------

test("score: not requested and unranked verdicts produce no score", () => {
  const output = evaluateScan({
    findings: [classical()],
    coverage: coverage(),
    libraries: [],
    agility: agilityAssessment({ callSiteFiles: 2, coreCallSiteFiles: 1 }),
    hybridCredits: [],
    profile: "nist",
    standards,
    scoring: standards.scoring,
    requestScore: false,
  });
  assert.equal(output.score, undefined);

  const unranked = evaluateScan({
    findings: [],
    coverage: coverage({ filesTotal: 5, filesScanned: 5 }),
    libraries: [],
    agility: agilityAssessment({}),
    hybridCredits: [],
    profile: "nist",
    standards,
    scoring: standards.scoring,
    requestScore: true,
  });
  assert.equal(unranked.verdict.verdict, "no-crypto-in-source");
  assert.equal(unranked.score, undefined, "unranked verdicts produce no score");
});

test("score: weighted mean and the exposure-zero cap", () => {
  // nist, exposure 3, agility 3 → (3+3)/6 * 100 = 100.
  const perfect = computeScore({
    profile: "nist",
    exposure: 3,
    agility: 3,
    strengthGrade: null,
    scoring: standards.scoring,
    verdictRanked: true,
  });
  assert.equal(perfect?.value, 100);
  assert.equal(perfect?.capped, false);

  // Exposure 0 with high agility: uncapped 50 > cap 40 → capped at 40.
  const capped = computeScore({
    profile: "nist",
    exposure: 0,
    agility: 3,
    strengthGrade: null,
    scoring: standards.scoring,
    verdictRanked: true,
  });
  assert.equal(capped?.uncapped, 50);
  assert.equal(capped?.capped, true);
  assert.equal(capped?.value, 40);
  assert.equal(capped?.cap?.constant, 40);
  assert.ok((capped?.cap?.reason ?? "").length > 20);

  // Exposure 0 with low agility: uncapped below the cap → no capping.
  const low = computeScore({
    profile: "nist",
    exposure: 0,
    agility: 0,
    strengthGrade: null,
    scoring: standards.scoring,
    verdictRanked: true,
  });
  assert.equal(low?.capped, false);
  assert.equal(low?.value, 0);

  // cnsa2 averages three grades.
  const cnsa = computeScore({
    profile: "cnsa2",
    exposure: 3,
    agility: 3,
    strengthGrade: 3,
    scoring: standards.scoring,
    verdictRanked: true,
  });
  assert.equal(cnsa?.value, 100);
});

// ---------------------------------------------------------------------------
// 6.7 Gates
// ---------------------------------------------------------------------------

test("verdict gate: trip, pass and unranked-warning cases", () => {
  // Below the minimum → trip.
  const trip = evaluateVerdictGate("not-started", true, { minVerdict: "in-transition" });
  assert.equal(trip.tripped, true);
  // At or above the minimum → pass.
  const pass = evaluateVerdictGate("quantum-safe", true, { minVerdict: "in-transition" });
  assert.equal(pass.tripped, false);
  // Unranked without strict → pass with a warning.
  const unranked = evaluateVerdictGate("insufficient-data", false, { minVerdict: "in-transition" });
  assert.equal(unranked.tripped, false);
  assert.ok(unranked.warning, "an unranked verdict warns");
  // Unranked with strict → trip.
  const strict = evaluateVerdictGate("insufficient-data", false, { minVerdict: "in-transition", strict: true });
  assert.equal(strict.tripped, true);
  // No minimum → no gate.
  assert.equal(evaluateVerdictGate("not-started", true, {}).tripped, false);
});

test("severity gate: red in core trips, red only in tests passes", () => {
  const coreRed = [finding({ algorithm: "MD5", family: "hash", severity: "red", weakness: "weak-digest-security-use", pathClass: { value: "core", basis: "estimated" } })];
  const trip = evaluateSeverityGate(coreRed, { failOn: "red" });
  assert.equal(trip.tripped, true);
  assert.equal(trip.count, 1);

  const testRed = [finding({ algorithm: "MD5", family: "hash", severity: "red", weakness: "weak-digest-security-use", pathClass: { value: "test", basis: "estimated" } })];
  const pass = evaluateSeverityGate(testRed, { failOn: "red" });
  assert.equal(pass.tripped, false);

  // --fail-on yellow includes red.
  const yellowGate = evaluateSeverityGate([aes128()], { failOn: "yellow" });
  assert.equal(yellowGate.tripped, true);
  // No gate configured.
  assert.equal(evaluateSeverityGate(coreRed, {}).tripped, false);
});

// ---------------------------------------------------------------------------
// End-to-end evaluation
// ---------------------------------------------------------------------------

test("evaluateScan: produces grades, verdict, inventory together", () => {
  const output = evaluateScan({
    findings: [classical(), pqcKem768()],
    coverage: coverage(),
    libraries: [library("circl", "ready")],
    agility: agilityAssessment({ callSiteFiles: 2, coreCallSiteFiles: 1, configSelectedAlgorithms: true, libraryPaths: [{ name: "circl", pqcPath: "ready" }] }),
    hybridCredits: [],
    profile: "nist",
    standards,
    scoring: standards.scoring,
    requestScore: true,
  });
  assert.equal(output.grades.sec11Exposure, 1);
  assert.equal(output.grades.sec13Agility, 3);
  assert.equal(output.verdict.verdict, "in-transition");
  assert.ok(output.inventory.length >= 2);
  assert.ok(output.score);
  assert.equal(output.score.basis, "estimated");
});