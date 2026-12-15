// SPDX-License-Identifier: Apache-2.0
// Task 4.2: ported normalizer tests. Cases come from the upstream reference's
// crypto rule test suite (the algorithm-vocabulary, hybrid-credit and PQC
// facts blocks) and are the behavioral spec for src/lib/normalize.ts.

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  asymAlg,
  pqcAlg,
  classifyPqc,
  pqcParamSet,
  isCategory5,
  sshUse,
} from "../src/lib/normalize.js";

test("asymAlg: JWT and JCA tokens normalize to the exposure vocabulary", () => {
  // Rules capture the bare JWT prefix (RS/ES/PS), not the full algorithm name.
  assert.equal(asymAlg("RS"), "RSA");
  assert.equal(asymAlg("PS"), "RSA");
  assert.equal(asymAlg("ES"), "ECDSA");
  assert.equal(asymAlg("EdDSA"), "Ed25519");
  assert.equal(asymAlg("RSA"), "RSA");
  assert.equal(asymAlg("SHA256withRSA"), "RSA");
  assert.equal(asymAlg("RSASSA-PSS"), "RSA");
  assert.equal(asymAlg("RSA-OAEP"), "RSA");
  assert.equal(asymAlg("ECDSA"), "ECDSA");
  assert.equal(asymAlg("ECDH"), "ECDH");
  assert.equal(asymAlg("ECDHE"), "ECDH");
  assert.equal(asymAlg("Ed25519"), "Ed25519");
  assert.equal(asymAlg("Ed448"), "Ed448");
  assert.equal(asymAlg("X25519"), "X25519");
  assert.equal(asymAlg("XdH"), "X25519");
  assert.equal(asymAlg("X448"), "X448");
  assert.equal(asymAlg("DSA"), "DSA");
  assert.equal(asymAlg("SHA1withDSA"), "DSA");
  assert.equal(asymAlg("DH"), "DH");
  assert.equal(asymAlg("DiffieHellman"), "DH");
  assert.equal(asymAlg("ffdhe2048"), "DH");
  assert.equal(asymAlg("DHE"), "DH");
  assert.equal(asymAlg("EC"), "EC");
  assert.equal(asymAlg("ECC"), "EC");
});

test("pqcAlg: PQC and hybrid tokens normalize to the documented vocabulary", () => {
  assert.equal(pqcAlg("X25519MLKEM768"), "X25519MLKEM768");
  assert.equal(pqcAlg("x25519_kyber768"), "X25519MLKEM768");
  assert.equal(pqcAlg("mlkem768x25519"), "X25519MLKEM768");
  assert.equal(pqcAlg("Kyber768X25519"), "X25519MLKEM768");
  assert.equal(pqcAlg("SecP256r1MLKEM768"), "SecP256r1MLKEM768");
  assert.equal(pqcAlg("SecP384r1MLKEM1024"), "SecP384r1MLKEM1024");
  assert.equal(pqcAlg("XWing"), "X-Wing");
  assert.equal(pqcAlg("x-wing"), "X-Wing");
  assert.equal(pqcAlg("sntrup761x25519"), "sntrup761x25519");
  assert.equal(pqcAlg("ml-kem-768"), "ML-KEM");
  assert.equal(pqcAlg("mlkem"), "ML-KEM");
  assert.equal(pqcAlg("Kyber768"), "ML-KEM");
  assert.equal(pqcAlg("SLH-DSA-SHA2-128f"), "SLH-DSA");
  assert.equal(pqcAlg("SPHINCS+"), "SLH-DSA");
  assert.equal(pqcAlg("ml-dsa-87"), "ML-DSA");
  assert.equal(pqcAlg("Dilithium3"), "ML-DSA");
  assert.equal(pqcAlg("XMSS"), "LMS/XMSS");
  assert.equal(pqcAlg("LMS"), "LMS/XMSS");
  assert.equal(pqcAlg("HSS"), "LMS/XMSS");
  assert.equal(pqcAlg("encapsulate"), "ML-KEM");
  assert.equal(pqcAlg("oqs"), "PQC-library");
  assert.equal(pqcAlg("@noble/post-quantum"), "PQC-library");
});

test("classifyPqc: FIPS families are standard, drafts and unapproved schemes are not", () => {
  for (const token of ["ML-KEM-768", "ML-DSA-87", "SLH-DSA-SHA2-128f", "LMS", "XMSS", "X25519MLKEM768", "encapsulate", "crypto.encapsulate("]) {
    assert.equal(classifyPqc(token), "fips", token);
  }
  for (const token of ["Kyber768", "Dilithium3", "SPHINCS+", "X-Wing", "sntrup761x25519", "Falcon", "FN-DSA", "HQC", "PQC-library"]) {
    assert.equal(classifyPqc(token), "non-standard", token);
  }
});

test("pqcParamSet: visible parameter sets only, never defaulted", () => {
  assert.equal(pqcParamSet("ML-KEM-768"), "ML-KEM-768");
  assert.equal(pqcParamSet("mlkem.GenerateKey1024"), "ML-KEM-1024");
  assert.equal(pqcParamSet("MlDsa65"), "ML-DSA-65");
  assert.equal(pqcParamSet("ML_DSA_87"), "ML-DSA-87");
  assert.equal(pqcParamSet("SLH-DSA-SHA2-128f"), "SLH-DSA-SHA2-128f");
  assert.equal(pqcParamSet("Kyber768"), null, "Kyber drafts are not parameter-set matched");
  assert.equal(pqcParamSet("ML-KEM"), null, "no visible set");
  assert.equal(pqcParamSet("X25519MLKEM768"), "ML-KEM-768");
});

test("isCategory5: CNSA 2.0 Category 5 parameter sets", () => {
  assert.equal(isCategory5("ML-KEM-1024"), true);
  assert.equal(isCategory5("ML-DSA-87"), true);
  assert.equal(isCategory5("ML-KEM-768"), false);
  assert.equal(isCategory5("ML-DSA-65"), false);
  // 256-bit LMS/XMSS variants per SP 800-208 parameter naming.
  assert.equal(isCategory5(null, "LMS_SHA256_256"), true);
  assert.equal(isCategory5(null, "XMSS_N32"), true);
  assert.equal(isCategory5(null, "LMS_SHA256_192"), false);
  assert.equal(isCategory5(null, "ML-KEM"), false);
});

test("sshUse: KexAlgorithms is key exchange, other lists are signatures", () => {
  assert.equal(sshUse("KexAlgorithms"), "key-exchange");
  assert.equal(sshUse("kexalgorithms"), "key-exchange");
  assert.equal(sshUse("HostKeyAlgorithms"), "signature");
  assert.equal(sshUse("PubkeyAcceptedAlgorithms"), "signature");
  assert.equal(sshUse("CASignatureAlgorithms"), "signature");
});