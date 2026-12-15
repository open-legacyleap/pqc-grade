// SPDX-License-Identifier: Apache-2.0
// CycloneDX 1.6 CBOM builder (tasks 7.4/7.5; cbom-export spec).
//
// A derived view of one scan result: it never feeds a score, a grade or the
// verdict. Same input ⇒ byte-identical output: the serial number is a UUIDv5
// of the result content under the pqcgrade namespace, the timestamp is the
// scan time, and every list is sorted. Assets carry algorithm, size, file and
// line only — never key bytes, certificate bodies, subject names or serials.
//
// Structure follows the CycloneDX 1.6 schema bundled in data/schemas/; the
// asset/occurrence/protocol modelling follows the upstream reference (see
// THIRD_PARTY.md).

import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import type { Finding, LibraryEntry, ScanResult } from "../../types.js";
import { loadRules } from "../rules.js";
import { languageOf } from "../languages.js";

type Json = Record<string, unknown>;

// ---------------------------------------------------------------------------
// UUIDv5 (RFC 4122 §4.3) — name-based, SHA-1. The namespace is itself a
// UUIDv5 of the product name under the DNS namespace.
// ---------------------------------------------------------------------------

function uuidV5(name: string, namespace: Buffer): string {
  const h = createHash("sha1").update(namespace).update(name).digest();
  h[6] = ((h[6] ?? 0) & 0x0f) | 0x50;
  h[8] = ((h[8] ?? 0) & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString("hex");
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20, 32)}`;
}

const NAMESPACE_DNS = Buffer.from("6ba7b8109dad11d180b400c04fd430c8", "hex");
/** The pqcgrade namespace: a UUIDv5 of the product name under the DNS namespace. */
export const PQC_GRADE_NAMESPACE = Buffer.from(uuidV5("pqcgrade", NAMESPACE_DNS).replace(/-/g, ""), "hex");

/** The CBOM serial number: a UUIDv5 of the result content hash under the pqcgrade namespace. */
export function cbomSerialNumber(contentFingerprint: string): string {
  return `urn:uuid:${uuidV5(contentFingerprint, PQC_GRADE_NAMESPACE)}`;
}

const slug = (s: string): string =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** Parameter-set identifier from a named set: `ML-KEM-768` → `768`. */
function paramId(paramSet: string): string {
  return paramSet.replace(/^(?:ML-KEM|ML-DSA|SLH-DSA)-/, "");
}

/** NIST post-quantum security category for a named parameter set (IR 8547 / FIPS 203-205 tables). */
function pqcLevel(paramSet: string | null | undefined): number | undefined {
  if (!paramSet) return undefined;
  const levels: Record<string, number> = {
    "ML-KEM-512": 1,
    "ML-KEM-768": 3,
    "ML-KEM-1024": 5,
    "ML-DSA-44": 2,
    "ML-DSA-65": 3,
    "ML-DSA-87": 5,
  };
  if (levels[paramSet] != null) return levels[paramSet];
  const slh = /^SLH-DSA-\w+-(128|192|256)[sf]$/.exec(paramSet);
  return slh ? ({ 128: 1, 192: 3, 256: 5 } as Record<string, number>)[slh[1] ?? ""] : undefined;
}

/** Symmetric / hash categories the standard defines: AES-192 → 3, SHA-384 → 4. */
function symmetricLevel(algorithm: string): number | undefined {
  return ({ "AES-128": 1, "AES-192": 3, "AES-256": 5, "SHA-384": 4 } as Record<string, number>)[algorithm];
}

const HYBRID = /^(X25519MLKEM768|SecP256r1MLKEM768|SecP384r1MLKEM1024|sntrup761x25519|X-Wing)$/;
/** A hybrid group's classical key-exchange half, which a hybrid line never records as its own finding. */
const HYBRID_CLASSICAL: Record<string, string> = {
  X25519MLKEM768: "X25519",
  SecP256r1MLKEM768: "ECDH",
  SecP384r1MLKEM1024: "ECDH",
  sntrup761x25519: "X25519",
  "X-Wing": "X25519",
};

type Classified = {
  name: string;
  primitive: string;
  paramSet?: string;
  curve?: string;
  level?: number;
  stdClass?: string;
  weakness?: string;
  key: string;
};

/** Classify a finding into an algorithm asset (primitive per the cbom-export spec). */
function classify(f: Finding): Classified {
  if (f.kind === "inventory") {
    const level = symmetricLevel(f.algorithm);
    const primitive =
      f.family === "hash"
        ? "hash"
        : f.family === "block-cipher"
          ? "block-cipher"
          : f.family === "stream-cipher"
            ? "stream-cipher"
            : f.family === "mac"
              ? "mac"
              : f.family === "kdf"
                ? "kdf"
                : "unknown";
    return { name: f.algorithm, primitive, ...(level != null ? { level } : {}), key: f.algorithm };
  }
  if (f.kind === "pqc-use" || f.kind === "hybrid-component" || f.family.startsWith("pqc") || f.family === "hybrid") {
    const ps = f.paramSet ?? null;
    const primitive = HYBRID.test(f.algorithm) ? "combiner" : f.family === "pqc-kem" ? "kem" : "signature";
    const level = pqcLevel(ps);
    return {
      name: f.algorithm,
      primitive,
      ...(ps && primitive !== "combiner" ? { paramSet: paramId(ps) } : {}),
      ...(level != null ? { level } : {}),
      ...(f.stdClass ? { stdClass: f.stdClass } : {}),
      key: `${f.algorithm}|${ps ?? ""}|${f.stdClass ?? ""}`,
    };
  }
  if (f.family === "classical-asymmetric") {
    const primitive = f.use === "signature" ? "signature" : f.use === "key-exchange" ? "key-agree" : "unknown";
    return {
      name: f.algorithm,
      primitive,
      ...(f.keySizeBits ? { paramSet: String(f.keySizeBits) } : {}),
      key: `${f.algorithm}|${f.keySizeBits ?? ""}|${f.use}`,
    };
  }
  // Weak / legacy primitives (red, yellow): inventoried like any other, with the weakness as a property.
  if (f.algorithm === "P-256") {
    return {
      name: "ECDSA/ECDH",
      primitive: "unknown",
      curve: "secp256r1",
      ...(f.weakness ? { weakness: f.weakness } : {}),
      key: "P-256",
    };
  }
  const primitive =
    f.family === "hash"
      ? "hash"
      : f.family === "block-cipher"
        ? "block-cipher"
        : f.family === "stream-cipher"
          ? "stream-cipher"
          : f.family === "mac"
            ? "mac"
            : f.family === "kdf"
              ? "kdf"
              : "unknown";
  return {
    name: f.algorithm,
    primitive,
    ...(f.keySizeBits ? { paramSet: String(f.keySizeBits) } : {}),
    ...(f.weakness ? { weakness: f.weakness } : {}),
    key: `${f.algorithm}|${f.keySizeBits ?? ""}|weak:${f.weakness ?? ""}`,
  };
}

function refFor(c: Classified, use: string | undefined): string {
  const parts = [
    slug(c.name),
    c.paramSet ? slug(c.paramSet) : c.curve ? slug(c.curve) : "",
    c.weakness ? `weak-${slug(c.weakness)}` : "",
    use === "signature" ? "sig" : use === "key-exchange" ? "kex" : "",
  ].filter(Boolean);
  return `crypto/algorithm/${parts.join("-")}`;
}

const PURL: Record<string, (name: string, version: string | null) => string> = {
  npm: (n, v) => `pkg:npm/${n.startsWith("@") ? `%40${n.slice(1)}` : n}${v ? `@${v}` : ""}`,
  pypi: (n, v) => `pkg:pypi/${n}${v ? `@${v}` : ""}`,
  maven: (n, v) => {
    const [g, a] = n.split(":");
    return `pkg:maven/${g}${a ? `/${a}` : ""}${v ? `@${v}` : ""}`;
  },
  go: (n, v) => `pkg:golang/${n}${v ? `@${v}` : ""}`,
};

const byStr = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

type Occurrence = { location: string; line: number; pathClass: string };
type Asset = {
  ref: string;
  name: string;
  primitive: string;
  paramSet?: string;
  curve?: string;
  level?: number;
  stdClass?: string;
  weakness?: string;
  occ: Map<string, Occurrence>;
};
type KeyMat = { ref: string; block: string; algorithmRef: string; size?: number; occ: Occurrence };
type Protocol = {
  type: "tls" | "ssh";
  file: string;
  line: number;
  refs: Set<string>;
  pathClass: string;
};

export interface CbomInput {
  result: ScanResult;
  /**
   * The detection record the CBOM documents; defaults to result.findings.
   * The CBOM is a profile-independent bill of materials: under NIST the
   * CNSA-only Yellow classes are not raised as findings, but they remain
   * part of the scanned cryptography, so the CBOM keeps every occurrence
   * (cbom-export spec: occurrences are complete).
   */
  findings?: Finding[];
}

/** Build the CycloneDX 1.6 CBOM document from a scan result. */
export function buildCbom(input: CbomInput): Json {
  const { result } = input;
  const findings = input.findings ?? result.findings;
  const rules = loadRules();

  const assets = new Map<string, Asset>();
  const upsert = (c: Classified, use: string | undefined, f: Finding): Asset => {
    const ref = refFor(c, use);
    let a = assets.get(ref);
    if (!a) {
      a = {
        ref,
        name: c.name,
        primitive: c.primitive,
        paramSet: c.paramSet,
        curve: c.curve,
        level: c.level,
        stdClass: c.stdClass,
        weakness: c.weakness,
        occ: new Map(),
      };
      assets.set(ref, a);
    }
    a.occ.set(`${f.file}\u0000${f.line}`, { location: f.file, line: f.line, pathClass: f.pathClass.value });
    return a;
  };

  const keyMaterial: KeyMat[] = [];
  const protocols = new Map<string, Protocol>();

  for (const f of findings) {
    const c = classify(f);
    const asset = upsert(c, f.kind === "inventory" ? undefined : f.use, f);

    if (f.kind === "key-material") {
      const block = f.rule.replace(/^key-material-/, "");
      if (f.algorithm === "opaque") {
        keyMaterial.push({
          ref: `crypto/key/${slug(f.file)}-${f.line}`,
          block,
          algorithmRef: "",
          occ: { location: f.file, line: f.line, pathClass: f.pathClass.value },
        });
      } else if (!/short-rsa|p256|dsa$/.test(f.rule)) {
        keyMaterial.push({
          ref: `crypto/key/${slug(f.file)}-${f.line}`,
          block,
          algorithmRef: asset.ref,
          ...(f.keySizeBits ? { size: f.keySizeBits } : {}),
          occ: { location: f.file, line: f.line, pathClass: f.pathClass.value },
        });
      }
      continue;
    }

    // Protocol assets: findings on TLS/SSH configuration files.
    const surface = surfaceOf(f.file);
    if (surface === "tls-config" || surface === "ssh-config") {
      const type = surface === "ssh-config" ? "ssh" : "tls";
      const key = `${type}|${f.file}`;
      const p = protocols.get(key) ?? { type, file: f.file, line: f.line, refs: new Set<string>(), pathClass: f.pathClass.value };
      p.line = Math.min(p.line, f.line);
      p.refs.add(asset.ref);
      // A hybrid group references its classical half too.
      const classical = HYBRID_CLASSICAL[f.algorithm];
      if (classical && (f.kind === "pqc-use" || f.family === "hybrid")) {
        const half = upsert(
          { name: classical, primitive: "key-agree", key: classical },
          "key-exchange",
          f,
        );
        p.refs.add(half.ref);
      }
      protocols.set(key, p);
    }
  }

  const occurrences = (a: Asset): Json[] =>
    [...a.occ.values()]
      .sort((x, y) => byStr(x.location, y.location) || x.line - y.line)
      .map((o) => ({ location: o.location, line: o.line, additionalContext: `pqcgrade:path_class=${o.pathClass}` }));

  const components: Json[] = [];
  for (const a of [...assets.values()].sort((x, y) => byStr(x.ref, y.ref))) {
    const algorithmProperties: Json = { primitive: a.primitive };
    if (a.paramSet) algorithmProperties.parameterSetIdentifier = a.paramSet;
    if (a.curve) algorithmProperties.curve = a.curve;
    if (a.level != null) algorithmProperties.nistQuantumSecurityLevel = a.level;
    const props: Json[] = [];
    if (a.stdClass) props.push({ name: "pqcgrade:std_class", value: a.stdClass });
    if (a.weakness) props.push({ name: "pqcgrade:weakness", value: a.weakness });
    components.push({
      type: "cryptographic-asset",
      "bom-ref": a.ref,
      name: a.name,
      cryptoProperties: { assetType: "algorithm", algorithmProperties },
      ...(a.occ.size ? { evidence: { occurrences: occurrences(a) } } : {}),
      ...(props.length ? { properties: props } : {}),
    });
  }

  for (const k of keyMaterial.sort((x, y) => byStr(x.ref, y.ref))) {
    const isCert = k.block === "certificate";
    const base = {
      type: "cryptographic-asset",
      "bom-ref": k.ref,
      evidence: {
        occurrences: [
          { location: k.occ.location, line: k.occ.line, additionalContext: `pqcgrade:path_class=${k.occ.pathClass}` },
        ],
      },
    };
    if (isCert) {
      components.push({
        ...base,
        name: "certificate",
        cryptoProperties: {
          assetType: "certificate",
          certificateProperties: {
            ...(k.algorithmRef ? { signatureAlgorithmRef: k.algorithmRef } : {}),
            certificateFormat: "X.509",
          },
        },
      });
    } else {
      const type = k.block === "private-key" ? "private-key" : k.block === "keystore" ? "other" : "public-key";
      components.push({
        ...base,
        name: k.block,
        cryptoProperties: {
          assetType: "related-crypto-material",
          relatedCryptoMaterialProperties: {
            type,
            ...(k.size ? { size: k.size } : {}),
            ...(k.algorithmRef ? { algorithmRef: k.algorithmRef } : {}),
          },
        },
      });
    }
  }

  for (const p of [...protocols.values()].sort((x, y) => byStr(`${x.type}|${x.file}`, `${y.type}|${y.file}`))) {
    components.push({
      type: "cryptographic-asset",
      "bom-ref": `crypto/protocol/${p.type}/${slug(p.file)}`,
      name: p.type.toUpperCase(),
      cryptoProperties: {
        assetType: "protocol",
        protocolProperties: { type: p.type, cryptoRefArray: [...p.refs].sort(byStr) },
      },
      evidence: {
        occurrences: [{ location: p.file, line: p.line, additionalContext: `pqcgrade:path_class=${p.pathClass}` }],
      },
    });
  }

  // Library components.
  const libs: Json[] = result.libraries
    .map((l: LibraryEntry) => {
      const purl = l.kind === "library" ? PURL[l.ecosystem]?.(l.name, l.version ?? null) : undefined;
      return {
        type: l.kind === "library" ? "library" : "platform",
        "bom-ref": `lib/${slug(l.ecosystem)}/${slug(l.name)}${l.version ? `@${l.version}` : ""}`,
        name: l.name,
        ...(l.version ? { version: l.version } : {}),
        ...(purl ? { purl } : {}),
        properties: [
          { name: "pqcgrade:ecosystem", value: l.ecosystem },
          { name: "pqcgrade:pqc_path", value: l.pqcPath },
          ...(l.snapshotMinVersion ? [{ name: "pqcgrade:pqc_min_version", value: l.snapshotMinVersion }] : []),
        ],
      };
    })
    .sort((x, y) => byStr(String(x["bom-ref"]), String(y["bom-ref"])));
  components.push(...libs);

  // Metadata properties: the honesty fields (cbom-export spec).
  const covered = result.coverage.detectedLanguages
    .map((d) => d.language)
    .filter((l) => !result.coverage.uncoveredLanguages.some((u) => u.language === l));
  const uncovered = result.coverage.uncoveredLanguages.map((u) => u.language);
  const truncated = result.coverage.scopeLimited;
  const properties: Json[] = [
    { name: "pqcgrade:rule-data-version", value: rules.engine.ruleDataVersion },
    { name: "pqcgrade:covered-languages", value: covered.join(",") },
    { name: "pqcgrade:uncovered-languages", value: uncovered.join(",") },
    { name: "pqcgrade:not-examined", value: result.coverage.notExamined.join("; ") },
    { name: "pqcgrade:files-scanned", value: `${result.coverage.filesScanned}/${result.coverage.filesTotal}` },
    { name: "pqcgrade:truncated", value: String(truncated) },
    ...(result.standards.snapshot.version
      ? [{ name: "pqcgrade:pqc-snapshot-version", value: result.standards.snapshot.version }]
      : []),
    {
      name: "pqcgrade:inventory-note",
      value: truncated
        ? "Lower bound: the walk hit a budget or size cap before every candidate file was read. This is not a complete inventory."
        : "Static analysis only: an empty or partial inventory is not evidence that no cryptography is used.",
    },
  ];

  const document: Json = {
    $schema: "http://cyclonedx.org/schema/bom-1.6.schema.json",
    bomFormat: "CycloneDX",
    specVersion: "1.6",
    serialNumber: "", // filled below from the content hash
    version: 1,
    metadata: {
      timestamp: result.scanTime,
      tools: { components: [{ type: "application", name: "pqcgrade", version: result.tool.version }] },
      component: { type: "application", "bom-ref": "subject", name: result.target },
      properties,
    },
    components,
  };

  // The serial number is a UUIDv5 of the content hash under the pqcgrade
  // namespace: hash the document without the serial, then fill it in.
  const withoutSerial = { ...document, serialNumber: "" };
  const fingerprint = createHash("sha256").update(JSON.stringify(withoutSerial)).digest("hex");
  document.serialNumber = cbomSerialNumber(fingerprint);

  return document;
}

/** Surface inference for protocol-asset grouping (TLS/SSH config files). */
function surfaceOf(file: string): "tls-config" | "ssh-config" | null {
  const info = languageOf(file);
  return info.surface === "tls-config" || info.surface === "ssh-config" ? info.surface : null;
}

/** Render the CBOM as JSON text (deterministic). */
export function renderCbom(result: ScanResult, findings?: Finding[]): string {
  return `${JSON.stringify(buildCbom({ result, ...(findings ? { findings } : {}) }), null, 2)}\n`;
}

/** Write the CBOM to a path. */
export function writeCbom(result: ScanResult, path: string, findings?: Finding[]): void {
  writeFileSync(path, renderCbom(result, findings), "utf8");
}