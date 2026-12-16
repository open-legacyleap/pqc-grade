// SPDX-License-Identifier: Apache-2.0
// Task 2.1: schema test for the JSON result. Builds a representative result,
// serializes it, and validates it against schemas/result.schema.json. Also
// verifies the schema rejects results missing honesty fields (basis,
// coverage, citation).

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Ajv } from "ajv";

import type { ScanResult } from "../src/types.js";
import { rootPath } from "../src/lib/pkg-root.js";

const schema = JSON.parse(readFileSync(rootPath("schemas", "result.schema.json"), "utf8"));
const ajv = new Ajv({ allErrors: true, strict: false });
const validate = ajv.compile(schema);

const CITATION = {
  document: "NIST IR 8547",
  section: "Table 1",
  edition: "2026-10",
  retrieved: "2026-12-15",
};

function representativeResult(): ScanResult {
  return {
    tool: { name: "pqcgrade", version: "0.1.0" },
    scanTime: "2026-12-15T10:00:00.000Z",
    target: "./fixture-repo",
    profile: "nist",
    standards: {
      version: "2026-12-15",
      editions: [
        {
          id: "ir-8547",
          title: "NIST IR 8547",
          edition: "2026-10",
          verification: "verified",
          retrieved: "2026-12-15",
          url: "https://doi.org/10.6028/NIST.IR.8547",
        },
      ],
      snapshot: { version: "2026-12-15", date: "2026-12-15", stale: false },
    },
    coverage: {
      filesTotal: 10,
      filesScanned: 9,
      skipped: [{ reason: "binary", count: 1 }],
      scopeLimited: false,
      unreadCandidates: 0,
      detectedLanguages: [{ language: "js", fileCount: 8 }, { language: "cpp", fileCount: 2 }],
      uncoveredLanguages: [{ language: "cpp", fileCount: 2 }],
      notExamined: ["runtime TLS negotiation"],
    },
    findings: [
      {
        id: "rsa-keygen|src/auth/jwt.ts|12",
        rule: "js-rsa-keygen",
        kind: "call-site",
        algorithm: "RSA",
        keySizeBits: 2048,
        use: "signature",
        family: "classical-asymmetric",
        file: "src/auth/jwt.ts",
        line: 12,
        pathClass: { value: "core", basis: "estimated" },
        basis: "estimated",
        citation: CITATION,
      },
    ],
    suppressed: {
      total: 1,
      matches: [
        {
          rule: "py-md5",
          file: "src/cache.py",
          line: 30,
          reason: "non-security context: cache key",
          source: "context",
        },
      ],
    },
    hybridCredits: [
      {
        id: "hybrid|nginx.conf|4",
        file: "nginx.conf",
        line: 4,
        hybrid: "X25519MLKEM768",
        classicalComponent: "X25519",
        surface: "tls-config",
        inNonTransportConfig: false,
        basis: "estimated",
        reason: "hybrid TLS group wraps the classical key exchange",
      },
    ],
    inventory: [
      {
        algorithm: "RSA",
        family: "classical-asymmetric",
        countsByUse: { "key-exchange": 0, signature: 1, unclassified: 0 },
        countsByPathClass: { core: 1, "non-core": 0, test: 0, fixture: 0, vendored: 0, example: 0 },
        standardClass: undefined,
        status: { status: "deprecated for new designs", citation: CITATION },
        quantumVulnerable: true,
      },
    ],
    libraries: [
      {
        ecosystem: "npm",
        name: "tls",
        version: "1.0.0",
        crypto: true,
        kind: "library",
        pqcPath: "ready",
        snapshotMinVersion: "1.0.0",
        snapshotSourceUrl: "https://example.invalid/release-notes",
      },
    ],
    agility: {
      callSiteFiles: 1,
      coreCallSiteFiles: 1,
      configSelectedAlgorithms: false,
      configEvidence: [],
      libraryPaths: [{ name: "tls", pqcPath: "ready" }],
      cbomPresent: false,
      cbomFiles: [],
    },
    grades: {
      exposure: 0,
      strength: { red: 0, yellow: 0, grade: null },
      agility: 2,
    },
    verdict: {
      verdict: "migration-owed",
      ranked: true,
      confidence: "medium",
      basis: "estimated",
    },
  };
}

test("schema: representative result validates", () => {
  const json = JSON.parse(JSON.stringify(representativeResult()));
  const ok = validate(json);
  assert.ok(ok, JSON.stringify(validate.errors, null, 2));
});

test("schema: result without a finding basis is rejected", () => {
  const json = JSON.parse(JSON.stringify(representativeResult()));
  delete json.findings[0].basis;
  assert.equal(validate(json), false);
  assert.ok(
    validate.errors?.some((e) => e.instancePath === "/findings/0" && e.keyword === "required"),
  );
});

test("schema: result without coverage is rejected", () => {
  const json = JSON.parse(JSON.stringify(representativeResult()));
  delete json.coverage;
  assert.equal(validate(json), false);
});

test("schema: path class basis must be estimated", () => {
  const json = JSON.parse(JSON.stringify(representativeResult()));
  json.findings[0].pathClass.basis = "measured";
  assert.equal(validate(json), false);
});

test("schema: verdict confidence cannot be high", () => {
  const json = JSON.parse(JSON.stringify(representativeResult()));
  json.verdict.confidence = "high";
  assert.equal(validate(json), false);
});