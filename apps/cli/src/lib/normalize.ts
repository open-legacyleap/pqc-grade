// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 achalaggarwal-leap
//
// Portions of this file are derived from the leapscore project
// (https://github.com/open-legacyleap/leapscore), licensed under the Apache
// License, Version 2.0. Modified for PQC Grade: the use vocabulary is mapped
// to the PQC Grade model (key-exchange / signature / unclassified instead of
// kex / sig); the rule-use table moved into the declarative rule data (task
// 4.1); the isCategory5 size alternation was anchored to stop 192-bit LMS/XMSS
// variants matching via an internal "256"; the normalizers, standard-class
// classifier and parameter-set extractor are ported unchanged. See
// THIRD_PARTY.md.

import type { Use } from "../types.js";

/** Normalize a Java/JS/… algorithm token to the exposure vocabulary. */
export function asymAlg(token: string): string {
  const t = token.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (t === "rs" || t === "ps") return "RSA"; // JWT RS*/PS* prefixes
  if (t === "es") return "ECDSA"; // JWT ES* prefix
  if (t.startsWith("rsa") || t.endsWith("withrsa") || t.includes("rsaoaep") || t.includes("rsassa") || t.includes("rsapss")) return "RSA";
  if (t.includes("ecdsa")) return "ECDSA";
  if (t.includes("ecdh") || t === "ecdhe") return "ECDH";
  if (t === "ed25519" || t === "eddsa") return "Ed25519";
  if (t === "ed448") return "Ed448";
  if (t === "x25519" || t === "xdh") return "X25519";
  if (t === "x448") return "X448";
  if (t === "dsa" || t.endsWith("withdsa")) return "DSA";
  if (t === "dh" || t === "diffiehellman" || t.startsWith("ffdhe") || t === "dhe") return "DH";
  if (t === "ec" || t === "ecc") return "EC";
  return token.toUpperCase();
}

/** Normalize a PQC token (ML-KEM, hybrid group names, …). */
export function pqcAlg(token: string): string {
  const t = token.toLowerCase();
  if (/x25519mlkem768|x25519_?kyber768|mlkem768x25519/.test(t)) return "X25519MLKEM768";
  if (/secp256r1mlkem768/.test(t)) return "SecP256r1MLKEM768";
  if (/secp384r1mlkem1024/.test(t)) return "SecP384r1MLKEM1024";
  if (/kyber\d+x25519/.test(t)) return "X25519MLKEM768";
  if (/x-?wing/.test(t)) return "X-Wing";
  if (/sntrup761/.test(t)) return "sntrup761x25519";
  if (/ml[-_]?kem|mlkem|kyber/.test(t)) return "ML-KEM";
  if (/slh[-_]?dsa|slhdsa|sphincs/.test(t)) return "SLH-DSA";
  if (/ml[-_]?dsa|mldsa|dilithium/.test(t)) return "ML-DSA";
  if (/xmss|lms|hss/.test(t)) return "LMS/XMSS";
  if (/^encapsulate$/.test(t)) return "ML-KEM";
  if (/oqs|noble\/post-quantum|pqcrypto/.test(t)) return "PQC-library";
  return token;
}

/**
 * Standardization class of a PQC use: `fips` for the NIST-approved families
 * (ML-KEM FIPS 203, ML-DSA FIPS 204, SLH-DSA FIPS 205, LMS/HSS/XMSS SP
 * 800-208, and hybrids with an ML-KEM input), `non-standard` for drafts and
 * unapproved schemes (Kyber/Dilithium drafts, SPHINCS+, X-Wing, sntrup761,
 * FN-DSA, HQC) and for the bare `PQC-library` fallback. Classified from the
 * matched token, never inferred from context.
 */
export type StdClass = "fips" | "non-standard";

const FIPS_FAMILY = /ml[-_]?kem|mlkem|ml[-_]?dsa|mldsa|slh[-_]?dsa|slhdsa|(?<![a-z])(?:lms|hss|xmss(?:mt)?)(?![a-z])/i;
const NON_FIPS_MARK = /kyber|dilithium|sphincs|draft|x-?wing|sntrup|falcon|fn-?dsa|hqc/i;

export function classifyPqc(token: string): StdClass {
  if (/^encapsulate\W*$/i.test(token.trim().replace(/^(?:crypto\.)/i, ""))) return "fips";
  if (/(?:^|\W)(?:crypto\.)?encapsulate\(/i.test(token) && !NON_FIPS_MARK.test(token)) return "fips";
  return FIPS_FAMILY.test(token) && !NON_FIPS_MARK.test(token) ? "fips" : "non-standard";
}

/**
 * Named parameter set visible in the matched token (`ML-KEM-768`,
 * `mlkem.GenerateKey1024`, `MlDsa65`, `ML_DSA_87`, an OID-derived
 * `ML-KEM-512`); `null` when none is visible — never defaulted.
 */
export function pqcParamSet(token: string): string | null {
  const kem = /(?:ml[-_]?kem|mlkem)[^\d\n]{0,32}?(512|768|1024)(?!\d)/i.exec(token);
  if (kem && !/kyber/i.test(token)) return `ML-KEM-${kem[1]}`;
  const dsa = /(?:ml[-_]?dsa|mldsa)[-_]?(44|65|87)(?!\d)/i.exec(token);
  if (dsa) return `ML-DSA-${dsa[1]}`;
  const slh = /slh[-_]?dsa[-_]?(sha2|shake)[-_](\d+)([sf])/i.exec(token);
  if (slh) {
    const alg = slh[1]?.toUpperCase() ?? "";
    const size = slh[2] ?? "";
    const speed = slh[3]?.toLowerCase() ?? "";
    return `SLH-DSA-${alg}-${size}${speed}`;
  }
  return null;
}

/**
 * Category-5 parameter sets (CNSA 2.0): ML-KEM-1024, ML-DSA-87, and the
 * 256-bit LMS/XMSS variants.
 *
 * Ported deviation: the upstream size alternation was unanchored, so a
 * 192-bit variant such as LMS_SHA256_192 matched via the "256" inside
 * "SHA256". The size token must now follow the algorithm prefix at a
 * separator boundary, per the spec's "256-bit LMS/XMSS" requirement.
 */
export function isCategory5(paramSet: string | null, token = ""): boolean {
  if (paramSet === "ML-KEM-1024" || paramSet === "ML-DSA-87") return true;
  return /(?:lms|hss|xmss)(?:\w*[-_])?(?:sha256_256|shake256_256|n32|256)\b/i.test(token);
}

/** SSH list directives: `KexAlgorithms` is key exchange; host-key / pubkey / CA lists are signatures. */
export function sshUse(directive: string): Use {
  return /^kexalgorithms$/i.test(directive) ? "key-exchange" : "signature";
}