// SPDX-License-Identifier: Apache-2.0
// Tasks 7.4/7.5: CBOM builder — offline schema validation, determinism,
// lower-bound-on-truncation, self-exclusion, asset modelling and metadata.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Ajv } from "ajv";

import { runScan } from "../src/lib/scan.js";
import { renderCbom, cbomSerialNumber, PQC_GRADE_NAMESPACE } from "../src/lib/output/cbom.js";
import { isPqcgradeCbom, detectCbomPresence } from "../src/lib/extract/cbom.js";
import { rootPath } from "../src/lib/pkg-root.js";
import type { ScanResult } from "../src/types.js";

const SCAN_TIME = "2026-12-15T12:00:00.000Z";
const CBOM_TARGET = rootPath("test", "fixtures", "cbom-target");

type CbomComponent = Record<string, unknown> & {
  name?: string;
  type?: string;
  purl?: string;
  properties?: Array<{ name: string; value: string }>;
  cryptoProperties?: {
    assetType?: string;
    algorithmProperties?: Record<string, unknown>;
    protocolProperties?: Record<string, unknown>;
    certificateProperties?: Record<string, unknown>;
    relatedCryptoMaterialProperties?: Record<string, unknown>;
  };
  evidence?: { occurrences?: Array<Record<string, unknown>> };
};

type CbomDoc = {
  bomFormat: string;
  specVersion: string;
  serialNumber: string;
  metadata: {
    timestamp: string;
    tools: { components: Array<{ name: string }> };
    properties: Array<{ name: string; value: string }>;
  };
  components: CbomComponent[];
};

function cbomDoc(result: ScanResult): CbomDoc {
  return JSON.parse(renderCbom(result)) as CbomDoc;
}

function prop(doc: CbomDoc, name: string): string | undefined {
  return doc.metadata.properties.find((p) => p.name === name)?.value;
}

// Offline validation setup: the bundled CycloneDX 1.6 schema plus its
// vendored references (spdx, jsf). No network access.
function makeValidator() {
  const ajv = new Ajv({ strict: false });
  ajv.addSchema(JSON.parse(readFileSync(rootPath("data", "schemas", "spdx.schema.json"), "utf8")));
  ajv.addSchema(JSON.parse(readFileSync(rootPath("data", "schemas", "jsf-0.82.schema.json"), "utf8")));
  const validate = ajv.compile(
    JSON.parse(readFileSync(rootPath("data", "schemas", "bom-1.6.schema.json"), "utf8")),
  );
  return validate;
}

function scanCbomTarget(overrides: Partial<Parameters<typeof runScan>[0]> = {}): ScanResult {
  return runScan({ root: CBOM_TARGET, profile: "nist", scanTime: SCAN_TIME, ...overrides }).result;
}

test("cbom: validates offline against the bundled CycloneDX 1.6 schema", () => {
  const validate = makeValidator();
  const doc = JSON.parse(renderCbom(scanCbomTarget())) as CbomDoc;
  const ok = validate(doc);
  assert.ok(ok, JSON.stringify(validate.errors?.slice(0, 5), null, 2));
  assert.equal(doc.bomFormat, "CycloneDX");
  assert.equal(doc.specVersion, "1.6");
});

test("cbom: byte-identical for identical input and options", () => {
  const first = renderCbom(scanCbomTarget());
  const second = renderCbom(scanCbomTarget());
  assert.equal(first, second);
  // The serial is a UUIDv5 of the content hash under the pqcgrade namespace.
  const doc = cbomDoc(scanCbomTarget());
  assert.match(doc.serialNumber, /^urn:uuid:[0-9a-f-]{36}$/);
  assert.ok(PQC_GRADE_NAMESPACE.length === 16);
});

test("cbom: ML-KEM-768 yields primitive kem and parameter set identifier 768", () => {
  const doc = cbomDoc(scanCbomTarget());
  const kem = doc.components.find(
    (c) =>
      c.name === "ML-KEM" &&
      c.cryptoProperties?.algorithmProperties?.primitive === "kem" &&
      c.cryptoProperties?.algorithmProperties?.parameterSetIdentifier === "768",
  );
  assert.ok(kem, "an ML-KEM-768 algorithm asset with primitive kem must exist");
  assert.equal(kem.cryptoProperties?.algorithmProperties?.parameterSetIdentifier, "768");
});

test("cbom: every occurrence is listed, sorted, with path class in additional context", () => {
  const dir = mkdtempSync(join(tmpdir(), "pqcgrade-cbom-occ-"));
  try {
    mkdirSync(join(dir, "src"), { recursive: true });
    const lines = Array.from({ length: 100 }, (_, i) => `generateKeyPairSync("rsa") // line ${i}`).join("\n");
    writeFileSync(join(dir, "src", "many.ts"), `${lines}\n`);
    const result = runScan({ root: dir, profile: "nist", scanTime: SCAN_TIME }).result;
    const doc = cbomDoc(result);
    const rsaAsset = doc.components.find(
      (c) => c.name === "RSA" && String(c["bom-ref"]).includes("crypto/algorithm"),
    );
    assert.ok(rsaAsset, "an RSA algorithm asset must exist");
    const occurrences = rsaAsset.evidence?.occurrences ?? [];
    assert.equal(occurrences.length, 100, "no occurrence dropped for length");
    // Sorted by location, then line number.
    for (let i = 1; i < occurrences.length; i++) {
      const prevOcc = occurrences[i - 1]!;
      const currOcc = occurrences[i]!;
      const prevLoc = String(prevOcc.location);
      const currLoc = String(currOcc.location);
      const prevLine = Number(prevOcc.line);
      const currLine = Number(currOcc.line);
      const ordered = prevLoc < currLoc || (prevLoc === currLoc && prevLine <= currLine);
      assert.ok(ordered, "occurrences sorted");
    }
    assert.match(String(occurrences[0]?.additionalContext), /^pqcgrade:path_class=/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("cbom: key material carries algorithm, size and file only", () => {
  const doc = cbomDoc(scanCbomTarget());
  const cert = doc.components.find((c) => c.cryptoProperties?.assetType === "certificate");
  assert.ok(cert, "a certificate asset must exist");
  const json = JSON.stringify(cert);
  // No subject names, serial numbers or key bodies.
  assert.equal(json.includes("pqcgrade-fixture"), false, "no subject name");
  assert.equal(json.includes("BEGIN CERTIFICATE"), false, "no certificate body");
});

test("cbom: TLS protocol asset references its algorithms and the hybrid classical half", () => {
  const doc = cbomDoc(scanCbomTarget());
  const protocol = doc.components.find((c) => c.cryptoProperties?.assetType === "protocol");
  assert.ok(protocol, "a protocol asset must exist for the TLS config");
  const props = protocol.cryptoProperties?.protocolProperties ?? {};
  assert.equal(props.type, "tls");
  const refs = (props.cryptoRefArray as string[]) ?? [];
  assert.ok(refs.some((r) => r.includes("x25519mlkem768")), "hybrid group referenced");
  assert.ok(refs.some((r) => r.includes("x25519") && r.includes("kex")), "classical half referenced");
});

test("cbom: library components carry pURL and PQC path", () => {
  const doc = cbomDoc(scanCbomTarget());
  const tweetnacl = doc.components.find((c) => c.name === "tweetnacl" && c.type === "library");
  assert.ok(tweetnacl, "tweetnacl library component");
  assert.equal(tweetnacl.purl, "pkg:npm/tweetnacl@1.0.3");
  const props = tweetnacl.properties ?? [];
  assert.ok(props.some((p) => p.name === "pqcgrade:pqc_path" && p.value === "none"));
  // The node runtime is a platform component.
  const node = doc.components.find((c) => c.name === "node" && c.type === "platform");
  assert.ok(node, "node runtime as platform component");
});

test("cbom: metadata records rule data version, languages, not-examined and truncation", () => {
  const doc = cbomDoc(scanCbomTarget());
  assert.match(prop(doc, "pqcgrade:rule-data-version") ?? "", /pqcgrade-rules/);
  assert.ok((prop(doc, "pqcgrade:not-examined") ?? "").includes("runtime TLS negotiation"));
  assert.equal(prop(doc, "pqcgrade:truncated"), "false");
  assert.match(prop(doc, "pqcgrade:inventory-note") ?? "", /not evidence that no cryptography is used/);
  // The tool is identified as pqcgrade.
  assert.equal(doc.metadata.tools.components[0]?.name, "pqcgrade");
});

test("cbom: a truncated walk states the inventory is a lower bound", () => {
  const result = scanCbomTarget({ maxTotalBytes: 30 });
  assert.equal(result.coverage.scopeLimited, true);
  const doc = cbomDoc(result);
  assert.equal(prop(doc, "pqcgrade:truncated"), "true");
  assert.match(prop(doc, "pqcgrade:inventory-note") ?? "", /Lower bound/);
});

test("cbom: self-exclusion — a pqcgrade-produced CBOM never counts as present", () => {
  const rendered = renderCbom(scanCbomTarget());
  assert.equal(isPqcgradeCbom(rendered), true, "our own CBOM names pqcgrade as the tool");
  const detection = detectCbomPresence(new Map([["out/bom.json", rendered]]));
  assert.equal(detection.cbomPresent, false, "self-produced CBOM is excluded");
  assert.equal(detection.cbomFiles[0]?.excluded, true);
  // A third-party CBOM still counts.
  const thirdParty = rendered.replace(/"name": "pqcgrade"/g, '"name": "other-scanner"');
  assert.equal(isPqcgradeCbom(thirdParty), false);
  const detection2 = detectCbomPresence(new Map([["out/bom.json", thirdParty]]));
  assert.equal(detection2.cbomPresent, true);
});

test("cbom: serial number derivation is stable", () => {
  const a = cbomSerialNumber("content-hash-a");
  const b = cbomSerialNumber("content-hash-a");
  const c = cbomSerialNumber("content-hash-b");
  assert.equal(a, b);
  assert.notEqual(a, c);
});

// The CBOM is a profile-independent bill of materials (cbom-export spec:
// occurrences are complete). Under NIST the CNSA-only Yellow classes are not
// raised as findings, but the CBOM keeps every occurrence via the complete
// detection record (CbomInput.findings / ScanRunOutput.cbomFindings).
test("cbom: keeps CNSA-only Yellow occurrences under NIST via the complete record", () => {
  const jsFixture = rootPath("test", "fixtures", "crypto", "js", "positive");
  const run = runScan({ root: jsFixture, profile: "nist", scanTime: SCAN_TIME });

  // The profile does not raise the AES-128 Yellow finding...
  assert.equal(
    run.result.findings.some((f) => f.severity === "yellow" && f.weakness === "aes-128"),
    false,
    "NIST raises no AES-128 Yellow finding",
  );
  // ...but the complete detection record keeps it for the CBOM.
  assert.ok(
    run.cbomFindings.some((f) => f.severity === "yellow" && f.weakness === "aes-128"),
    "the complete record keeps the AES-128 occurrence",
  );

  const names = (doc: CbomDoc): string[] =>
    doc.components
      .filter((c) => c.type === "cryptographic-asset")
      .map((c) => String(c.name));

  const withRecord = JSON.parse(
    renderCbom(run.result, run.cbomFindings),
  ) as CbomDoc;
  assert.ok(
    names(withRecord).includes("AES-128"),
    "the CBOM built from the complete record carries the AES-128 asset",
  );

  const withoutRecord = JSON.parse(renderCbom(run.result)) as CbomDoc;
  assert.equal(
    names(withoutRecord).includes("AES-128"),
    false,
    "the default (result findings) reflects the profile-raised findings only",
  );
});