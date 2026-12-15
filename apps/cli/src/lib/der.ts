// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 achalaggarwal-leap
//
// Portions of this file are derived from the leapscore project
// (https://github.com/open-legacyleap/leapscore), licensed under the Apache
// License, Version 2.0. Modified for PQC Grade: a maximum-input-size bound
// was added (MAX_KEY_MATERIAL_BYTES) on top of the upstream bounds; the TLV
// walker, OID table and block handling are ported unchanged. See
// THIRD_PARTY.md.
//
// Minimal DER/PEM reader for committed key and certificate material.
//
// Reads only the public-key algorithm OID and the key size (RSA modulus bits,
// EC named curve). No key bytes, certificate bodies, subject names or serial
// numbers are retained or returned: the result is {algorithm, key_bits?,
// block, line, pqc} and nothing else. No dependency — a hand-rolled TLV
// walker, bounded and exception-safe.

/** Largest input the reader will attempt to parse (1 MiB, matching the walk cap). */
export const MAX_KEY_MATERIAL_BYTES = 1_048_576;

export type KeyMaterialBlock =
  | "certificate"
  | "public-key"
  | "private-key"
  | "ssh-public-key"
  | "keystore";

export type KeyMaterial = {
  /** `RSA`, `ECDSA-P256`, `Ed25519`, `ML-DSA-65`, … or `opaque` when unparseable/encrypted. */
  algorithm: string;
  key_bits?: number;
  block: KeyMaterialBlock;
  /** 1-based line of the PEM `BEGIN` marker (1 for DER/keystore files). */
  line: number;
  /** True for post-quantum algorithms (ML-KEM / ML-DSA / SLH-DSA). */
  pqc: boolean;
};

type Tlv = { tag: number; start: number; end: number; next: number };

function readTlv(buf: Uint8Array, off: number): Tlv | null {
  if (off + 2 > buf.length) return null;
  const tag = buf[off];
  let len = buf[off + 1];
  let hdr = 2;
  if (len !== undefined && len & 0x80) {
    const n = len & 0x7f;
    if (n === 0 || n > 4 || off + 2 + n > buf.length) return null;
    len = 0;
    for (let i = 0; i < n; i++) len = len * 256 + (buf[off + 2 + i] ?? 0);
    hdr += n;
  }
  const start = off + hdr;
  const end = start + (len ?? 0);
  if (end > buf.length) return null;
  return { tag: tag ?? 0, start, end, next: end };
}

/** Children of a constructed TLV (bounded: at most 64). */
function children(buf: Uint8Array, t: Tlv): Tlv[] {
  const out: Tlv[] = [];
  let off = t.start;
  while (off < t.end && out.length < 64) {
    const c = readTlv(buf, off);
    if (!c) break;
    out.push(c);
    off = c.next;
  }
  return out;
}

function decodeOid(buf: Uint8Array, t: Tlv): string {
  const bytes = buf.subarray(t.start, t.end);
  if (!bytes.length) return "";
  const parts: number[] = [Math.floor((bytes[0] ?? 0) / 40), (bytes[0] ?? 0) % 40];
  let v = 0;
  for (let i = 1; i < bytes.length; i++) {
    const b = bytes[i] ?? 0;
    v = v * 128 + (b & 0x7f);
    if (!(b & 0x80)) {
      parts.push(v);
      v = 0;
    }
  }
  return parts.join(".");
}

/** Bit length of a DER INTEGER (leading zero octets ignored). */
function integerBits(buf: Uint8Array, t: Tlv): number {
  let i = t.start;
  while (i < t.end && buf[i] === 0) i++;
  if (i >= t.end) return 0;
  let bits = (t.end - i - 1) * 8;
  let top = buf[i] ?? 0;
  while (top) {
    bits++;
    top >>= 1;
  }
  return bits;
}

const OID_ALG: Record<string, string> = {
  "1.2.840.113549.1.1.1": "RSA",
  "1.2.840.113549.1.1.10": "RSA",
  "1.2.840.10040.4.1": "DSA",
  "1.2.840.113549.1.3.1": "DH",
  "1.2.840.10046.2.1": "DH",
  "1.3.101.110": "X25519",
  "1.3.101.111": "X448",
  "1.3.101.112": "Ed25519",
  "1.3.101.113": "Ed448",
  "2.16.840.1.101.3.4.3.17": "ML-DSA-44",
  "2.16.840.1.101.3.4.3.18": "ML-DSA-65",
  "2.16.840.1.101.3.4.3.19": "ML-DSA-87",
  "2.16.840.1.101.3.4.4.1": "ML-KEM-512",
  "2.16.840.1.101.3.4.4.2": "ML-KEM-768",
  "2.16.840.1.101.3.4.4.3": "ML-KEM-1024",
};
const EC_PUBLIC_KEY = "1.2.840.10045.2.1";
const CURVES: Record<string, string> = {
  "1.2.840.10045.3.1.7": "P256",
  "1.3.132.0.34": "P384",
  "1.3.132.0.35": "P521",
  "1.3.132.0.10": "secp256k1",
  "1.2.840.10045.3.1.1": "P192",
  "1.3.132.0.33": "P224",
};

function algFromOid(oid: string, curveOid?: string): string {
  if (oid === EC_PUBLIC_KEY) return `ECDSA-${(curveOid && CURVES[curveOid]) || "EC"}`;
  if (OID_ALG[oid]) return OID_ALG[oid];
  // SLH-DSA parameter sets occupy …4.3.20–31
  if (/^2\.16\.840\.1\.101\.3\.4\.3\.(2\d|3[01])$/.test(oid)) return "SLH-DSA";
  return "opaque";
}

export function isPqcAlgorithm(alg: string): boolean {
  return /^(ML-KEM|ML-DSA|SLH-DSA)/.test(alg);
}

/** AlgorithmIdentifier SEQUENCE → {algorithm, curve oid}. */
function readAlgId(buf: Uint8Array, seq: Tlv): { oid: string; curve?: string } | null {
  if (seq.tag !== 0x30) return null;
  const kids = children(buf, seq);
  if (!kids.length || kids[0]?.tag !== 0x06) return null;
  const oid = decodeOid(buf, kids[0]);
  const curve = kids[1]?.tag === 0x06 ? decodeOid(buf, kids[1]) : undefined;
  return { oid, curve };
}

/** SubjectPublicKeyInfo SEQUENCE → algorithm + size. */
function readSpki(buf: Uint8Array, spki: Tlv): { algorithm: string; key_bits?: number } | null {
  if (spki.tag !== 0x30) return null;
  const kids = children(buf, spki);
  if (kids.length < 2) return null;
  const first = kids[0];
  const second = kids[1];
  if (!first || !second) return null;
  const id = readAlgId(buf, first);
  if (!id) return null;
  const algorithm = algFromOid(id.oid, id.curve);
  if (algorithm === "RSA" && second.tag === 0x03) {
    // BIT STRING: one unused-bits octet, then RSAPublicKey SEQUENCE { modulus, e }
    const inner = readTlv(buf, second.start + 1);
    if (inner && inner.tag === 0x30) {
      const mod = children(buf, inner)[0];
      if (mod?.tag === 0x02) return { algorithm, key_bits: integerBits(buf, mod) };
    }
  }
  return { algorithm };
}

function readCertificate(buf: Uint8Array): { algorithm: string; key_bits?: number } | null {
  const cert = readTlv(buf, 0);
  if (!cert || cert.tag !== 0x30) return null;
  const tbs = children(buf, cert)[0];
  if (!tbs || tbs.tag !== 0x30) return null;
  const f = children(buf, tbs);
  // [0] version is optional; SPKI is the 6th field after it.
  const base = f[0]?.tag === 0xa0 ? 1 : 0;
  const spki = f[base + 5];
  return spki ? readSpki(buf, spki) : null;
}

function readPkcs8(buf: Uint8Array): { algorithm: string; key_bits?: number } | null {
  const top = readTlv(buf, 0);
  if (!top || top.tag !== 0x30) return null;
  const kids = children(buf, top);
  if (kids.length < 3) return null;
  const version = kids[0];
  const algId = kids[1];
  const privKey = kids[2];
  if (!version || !algId || !privKey) return null;
  if (version.tag !== 0x02) return null;
  const id = readAlgId(buf, algId);
  if (!id) return null;
  const algorithm = algFromOid(id.oid, id.curve);
  if (algorithm === "RSA" && privKey.tag === 0x04) {
    const inner = readTlv(buf, privKey.start);
    const bits = inner ? readPkcs1Bits(buf, inner) : null;
    return bits ? { algorithm, key_bits: bits } : { algorithm };
  }
  return { algorithm };
}

/** RSAPrivateKey / RSAPublicKey (PKCS#1) → modulus bits. */
function readPkcs1Bits(buf: Uint8Array, seq: Tlv): number | null {
  if (seq.tag !== 0x30) return null;
  const kids = children(buf, seq);
  // private: { version, modulus, … }; public: { modulus, e }
  const mod =
    kids.length > 2 && kids[0]?.tag === 0x02 && (kids[0].end ?? 0) - (kids[0].start ?? 0) === 1
      ? kids[1]
      : kids[0];
  return mod?.tag === 0x02 ? integerBits(buf, mod) : null;
}

function readEcPrivate(buf: Uint8Array): string {
  const top = readTlv(buf, 0);
  if (!top || top.tag !== 0x30) return "ECDSA-EC";
  const params = children(buf, top).find((k) => k.tag === 0xa0);
  const oidTlv = params ? readTlv(buf, params.start ?? 0) : null;
  const curve = oidTlv?.tag === 0x06 ? decodeOid(buf, oidTlv) : undefined;
  return `ECDSA-${(curve && CURVES[curve]) || "EC"}`;
}

const SSH_TYPES: Array<[RegExp, string]> = [
  [/ssh-ed25519/, "Ed25519"],
  [/ecdsa-sha2-nistp256/, "ECDSA-P256"],
  [/ecdsa-sha2-nistp384/, "ECDSA-P384"],
  [/ecdsa-sha2-nistp521/, "ECDSA-P521"],
  [/ssh-dss/, "DSA"],
  [/ssh-rsa|rsa-sha2-(256|512)/, "RSA"],
];

function sshType(text: string): string {
  for (const [re, alg] of SSH_TYPES) if (re.test(text)) return alg;
  return "opaque";
}

function b64(s: string): Uint8Array | null {
  try {
    const clean = s.replace(/[^A-Za-z0-9+/=]/g, "");
    if (!clean) return null;
    return new Uint8Array(Buffer.from(clean, "base64"));
  } catch {
    return null;
  }
}

function result(algorithm: string, block: KeyMaterialBlock, line: number, key_bits?: number): KeyMaterial {
  return { algorithm, block, line, pqc: isPqcAlgorithm(algorithm), ...(key_bits ? { key_bits } : {}) };
}

export const KEYSTORE_EXT = /\.(jks|jceks|keystore|p12|pfx|bks)$/i;
export const KEY_MATERIAL_EXT = /\.(pem|crt|cer|der|key|pub|csr)$/i;

/**
 * Read every key/certificate block from a committed file. PEM blocks are
 * enumerated; a binary `.der` is read as a certificate, then as SPKI; keystores
 * are recorded opaque without a parse attempt. Never throws.
 *
 * Bounds: inputs above MAX_KEY_MATERIAL_BYTES are refused; PEM blocks are
 * capped at 32; TLV children at 64 per constructed value; long-form lengths
 * at 4 octets; the text view at 256 KiB.
 */
export function readKeyMaterial(path: string, buf: Uint8Array): KeyMaterial[] {
  try {
    if (buf.length > MAX_KEY_MATERIAL_BYTES) return [];
    if (KEYSTORE_EXT.test(path)) return [result("opaque", "keystore", 1)];
    const text = Buffer.from(buf.subarray(0, 256 * 1024)).toString("latin1");
    const out: KeyMaterial[] = [];
    const pemRe = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/g;
    let m: RegExpExecArray | null;
    while ((m = pemRe.exec(text)) && out.length < 32) {
      const label = m[1] ?? "";
      const line = text.slice(0, m.index).split("\n").length;
      // Encrypted PEM (`Proc-Type: 4,ENCRYPTED`) bodies are not DER — opaque.
      if (/ENCRYPTED/.test(label) || /Proc-Type:\s*4,ENCRYPTED/.test(m[2] ?? "")) {
        out.push(result("opaque", "private-key", line));
        continue;
      }
      const body = (m[2] ?? "").replace(/^[A-Za-z-]+:.*$/gm, "");
      const der = b64(body);
      if (!der) continue;
      if (label === "CERTIFICATE" || label === "TRUSTED CERTIFICATE" || label === "X509 CERTIFICATE") {
        const r = readCertificate(der);
        out.push(result(r?.algorithm ?? "opaque", "certificate", line, r?.key_bits));
      } else if (label === "PUBLIC KEY") {
        const t = readTlv(der, 0);
        const r = t ? readSpki(der, t) : null;
        out.push(result(r?.algorithm ?? "opaque", "public-key", line, r?.key_bits));
      } else if (label === "RSA PUBLIC KEY") {
        const t = readTlv(der, 0);
        out.push(result("RSA", "public-key", line, (t && readPkcs1Bits(der, t)) || undefined));
      } else if (label === "PRIVATE KEY") {
        const r = readPkcs8(der);
        out.push(result(r?.algorithm ?? "opaque", "private-key", line, r?.key_bits));
      } else if (label === "RSA PRIVATE KEY") {
        const t = readTlv(der, 0);
        out.push(result("RSA", "private-key", line, (t && readPkcs1Bits(der, t)) || undefined));
      } else if (label === "EC PRIVATE KEY") {
        out.push(result(readEcPrivate(der), "private-key", line));
      } else if (label === "DSA PRIVATE KEY") {
        out.push(result("DSA", "private-key", line));
      } else if (label === "OPENSSH PRIVATE KEY") {
        // openssh-key-v1: the public key type string sits in the clear section.
        out.push(result(sshType(Buffer.from(der.subarray(0, 512)).toString("latin1")), "private-key", line));
      } else if (label === "CERTIFICATE REQUEST" || label === "NEW CERTIFICATE REQUEST") {
        const t = readTlv(der, 0);
        const info = t ? children(der, t)[0] : undefined;
        const spki = info ? children(der, info)[2] : undefined;
        const r = spki ? readSpki(der, spki) : null;
        out.push(result(r?.algorithm ?? "opaque", "public-key", line, r?.key_bits));
      }
    }
    if (out.length) return out;
    // OpenSSH public key lines (`ssh-rsa AAAA… comment`)
    const sshLines = text.split("\n");
    for (let i = 0; i < sshLines.length && out.length < 32; i++) {
      const l = sshLines[i] ?? "";
      if (/^(ssh-(rsa|dss|ed25519)|ecdsa-sha2-nistp\d+|rsa-sha2-\d+)\s+AAAA/.test(l.trim())) {
        out.push(result(sshType(l), "ssh-public-key", i + 1));
      }
    }
    if (out.length) return out;
    // Binary DER: certificate, else SPKI.
    if (buf.length > 2 && buf[0] === 0x30) {
      const cert = readCertificate(buf);
      if (cert && cert.algorithm !== "opaque") return [result(cert.algorithm, "certificate", 1, cert.key_bits)];
      const t = readTlv(buf, 0);
      const spki = t ? readSpki(buf, t) : null;
      if (spki) return [result(spki.algorithm, "public-key", 1, spki.key_bits)];
    }
    return [];
  } catch {
    return [];
  }
}