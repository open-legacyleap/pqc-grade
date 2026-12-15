// SPDX-License-Identifier: Apache-2.0
// Key-material extraction (task 4.5): maps parsed key/certificate blocks to
// findings. Only algorithm and size are carried — never key bytes, certificate
// bodies, subject names or serial numbers (crypto-inventory-scan spec).

import { readKeyMaterial, KEY_MATERIAL_EXT, KEYSTORE_EXT } from "../der.js";
import { classifyPqc, pqcParamSet } from "../normalize.js";
import { algorithmToFamily } from "./engine.js";
import type { Citation, Finding, PathClass } from "../../types.js";

const IR8547: Citation = {
  document: "NIST IR 8547",
  section: "Table 2 and Table 4",
  edition: "October 2026",
  retrieved: "2026-12-15",
  url: "https://doi.org/10.6028/NIST.IR.8547",
};
const IR8547_PQC: Citation = {
  document: "NIST IR 8547",
  section: "Table 3 and Table 5",
  edition: "October 2026",
  retrieved: "2026-12-15",
  url: "https://doi.org/10.6028/NIST.IR.8547",
};
const SP131A: Citation = {
  document: "NIST SP 800-131A Rev. 2",
  section: "Table 2",
  edition: "March 2019",
  retrieved: "2026-12-15",
  url: "https://doi.org/10.6028/NIST.SP.800-131Ar2",
};
const CNSA: Citation = {
  document: "NSA CNSA 2.0 advisory",
  section: "Elliptic curve requirements",
  edition: "unknown",
  retrieved: "2026-12-15",
  url: "https://www.iad.gov/niyte/CNSA/default.cfm",
};
const FIPS186: Citation = {
  document: "FIPS 186-5",
  section: "Section 5",
  edition: "February 3, 2023",
  retrieved: "2026-12-15",
  url: "https://doi.org/10.6028/NIST.FIPS.186-5",
};
const PROJECT: Citation = {
  document: "PQC Grade specification: crypto-inventory-scan",
  section: "No secrets or key bytes in output",
  edition: "pqcgrade-v1",
  retrieved: "2026-12-15",
};

export interface KeyMaterialExtractionInput {
  path: string;
  pathClass: PathClass;
  buffer: Buffer;
}

/** True when the path names committed key or certificate material. */
export function isKeyMaterialFile(path: string): boolean {
  return KEY_MATERIAL_EXT.test(path) || KEYSTORE_EXT.test(path);
}

/** Extract key-material findings from a committed key/certificate file. */
export function extractKeyMaterial(input: KeyMaterialExtractionInput): Finding[] {
  const { path, pathClass, buffer } = input;
  const materials = readKeyMaterial(path, new Uint8Array(buffer));
  const pathClassRef = { value: pathClass, basis: "estimated" as const };
  const findings: Finding[] = [];

  for (const k of materials) {
    const base = { file: path, line: k.line, pathClass: pathClassRef, basis: "measured" as const };

    if (k.algorithm === "opaque") {
      findings.push({
        id: `key-material-${k.block}|${path}|${k.line}|opaque`,
        rule: `key-material-${k.block}`,
        kind: "key-material",
        algorithm: "opaque",
        use: "unclassified",
        family: "other",
        severity: "info",
        citation: PROJECT,
        ...base,
      });
      continue;
    }

    const family = algorithmToFamily(k.algorithm);
    const citation = k.pqc ? IR8547_PQC : IR8547;
    findings.push({
      id: `key-material-${k.block}|${path}|${k.line}|${k.algorithm}`,
      rule: `key-material-${k.block}`,
      kind: "key-material",
      algorithm: k.algorithm,
      ...(k.key_bits ? { keySizeBits: k.key_bits } : {}),
      ...(k.pqc
        ? { token: k.algorithm, paramSet: pqcParamSet(k.algorithm) ?? undefined, stdClass: classifyPqc(k.algorithm) }
        : {}),
      use: "unclassified",
      family,
      citation,
      ...base,
    });

    if (k.algorithm === "RSA" && k.key_bits && k.key_bits < 2048) {
      findings.push({
        id: `key-material-short-rsa|${path}|${k.line}|RSA-${k.key_bits}`,
        rule: "key-material-short-rsa",
        kind: "key-material",
        algorithm: `RSA-${k.key_bits}`,
        keySizeBits: k.key_bits,
        use: "unclassified",
        family: "classical-asymmetric",
        severity: "red",
        weakness: "short-rsa",
        citation: SP131A,
        ...base,
      });
    }
    if (/P256$/.test(k.algorithm)) {
      findings.push({
        id: `key-material-p256|${path}|${k.line}|P-256`,
        rule: "key-material-p256",
        kind: "key-material",
        algorithm: "P-256",
        use: "unclassified",
        family: "classical-asymmetric",
        severity: "yellow",
        weakness: "p-256",
        citation: CNSA,
        ...base,
      });
    }
    if (k.algorithm === "DSA") {
      findings.push({
        id: `key-material-dsa|${path}|${k.line}|DSA`,
        rule: "key-material-dsa",
        kind: "key-material",
        algorithm: "DSA",
        use: "unclassified",
        family: "classical-asymmetric",
        severity: "red",
        weakness: "legacy-cipher",
        citation: FIPS186,
        ...base,
      });
    }
  }
  return findings;
}