# PQC Grade report

**Verdict:** in-transition (profile: nist)
**Reason:** classical-remains
**Confidence:** medium · **Basis:** estimated
**Score:** not requested

Scan time: 2026-12-15T12:00:00.000Z · Target: test/fixtures/scan-target
Standards data: 2026-12-16 · PQC snapshot: pqcgrade-pqc-2026.12-2 (2026-12-15)

## Coverage

- Files scanned: 5 of 5 candidates
- Scope limited: no
- Not examined:
  - runtime TLS negotiation
  - HSM- or CDN-terminated crypto
  - compiled binaries
  - transitive dependency code
  - database and message-queue stored data
  - browser and client-side crypto
  - container and cloud provider configuration

## Inventory

| Algorithm | Family | Param set | KEX | Sig | Unclass. | Core | Non-core | Discounted | Status | Citation |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| EC | classical-asymmetric | — | 0 | 0 | 1 | 0 | 0 | 1 | Elliptic-curve use without a specific curve named; treated as quantum-vulnerable (see the ECDSA and ECDH rows). | NIST IR 8547 Table 2 and Table 4 |
| RSA | classical-asymmetric | — | 0 | 0 | 1 | 1 | 0 | 0 | Quantum-vulnerable. Deprecated after 2030 and disallowed after 2035 under NIST standards and guidelines. | NIST IR 8547 Table 2 and Table 4 |
| X25519MLKEM768 | hybrid | ML-KEM-768 | 0 | 0 | 1 | 0 | 1 | 0 | A composite (hybrid) key-establishment technique can be FIPS 140-validated when at least one of its inputs comes from an approved scheme, even if other inputs are disallowed. | NIST IR 8547 Section 4.1.2 |

## Findings

### Red (0)

_None._

### Yellow (0)

_None._

### Quantum-vulnerable (2)

| File:line | Rule | Algorithm | Path class | Basis | Citation |
| --- | --- | --- | --- | --- | --- |
| `src/auth/jwt.ts:4` | js-keypair | RSA | core | estimated | NIST IR 8547 Table 2 and Table 4 (October 2026) |
| `tests/jwt.test.ts:3` | js-keypair | EC | test | estimated | NIST IR 8547 Table 2 and Table 4 (October 2026) |

### PQC (1)

| File:line | Rule | Algorithm | Path class | Basis | Citation |
| --- | --- | --- | --- | --- | --- |
| `deploy/nginx/site.conf:3` | tls-pqc | X25519MLKEM768 (ML-KEM-768) | non-core | estimated | NIST IR 8547 Section 4.1.2 (October 2026) |

### Suppressed (1)

| File:line | Rule | Reason | Source |
| --- | --- | --- | --- |
| `src/cache/etag.ts:4` | js-md5 | non-security context (e.g. cache key, checksum, fingerprint) | context |

### Hybrid credits (1)

| File:line | Hybrid | Classical component credited | Basis |
| --- | --- | --- | --- |
| `deploy/nginx/site.conf:3` | X25519MLKEM768 | ECDH | estimated |

## Agility

- Direct call-site files: 3 (1 core)
- Configuration-selected algorithms: no
- CBOM present: no
- Libraries:
  - npm/node@20 — PQC path: upgrade-required (minimum 24.7.0)
  - npm/tweetnacl@1.0.3 — PQC path: none

## Measured and estimated

- Findings: 0 measured (parsed structures), 3 estimated (pattern matches).
- The verdict, grades and agility are estimated (derived from pattern-matched findings).
- Path classes are estimated (a naming heuristic).

## Standards sources

Data version 2026-12-16. Pinned editions this report relies on:

| Document | Edition | Verification | Retrieved |
| --- | --- | --- | --- |
| [NIST IR 8547: Transition to Post-Quantum Cryptography Standards](https://doi.org/10.6028/NIST.IR.8547) | October 2026 | verified | 2026-12-15 |
| [FIPS 186-5: Digital Signature Standard (DSS)](https://doi.org/10.6028/NIST.FIPS.186-5) | February 3, 2023 | verified | 2026-12-15 |
| [FIPS 203: Module-Lattice-Based Key-Encapsulation Mechanism Standard (ML-KEM)](https://doi.org/10.6028/NIST.FIPS.203) | August 13, 2024 | verified | 2026-12-15 |
| [FIPS 204: Module-Lattice-Based Digital Signature Standard (ML-DSA)](https://doi.org/10.6028/NIST.FIPS.204) | August 13, 2024 | verified | 2026-12-15 |
| [FIPS 205: Stateless Hash-Based Digital Signature Standard (SLH-DSA)](https://doi.org/10.6028/NIST.FIPS.205) | August 13, 2024 | verified | 2026-12-15 |
| [NIST SP 800-208: Recommendation for Stateful Hash-Based Signature Schemes](https://doi.org/10.6028/NIST.SP.800-208) | October 2020 | verified | 2026-12-15 |
| [NIST SP 800-131A Rev. 2: Transitions, Recommendation for Transitioning the Use of Cryptographic Algorithms and Key Lengths](https://doi.org/10.6028/NIST.SP.800-131Ar2) | March 2019 | verified | 2026-12-15 |
| [NIST SP 800-38A: Recommendation for Block Cipher Modes of Operation](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-38a.pdf) | December 2001 | verified | 2026-12-15 |
| [RFC 6151: Updated Security Considerations for the MD5 Message-Digest and the HMAC-MD5 Algorithms](https://www.rfc-editor.org/rfc/rfc6151) | March 2011 | verified | 2026-12-15 |
| [RFC 7465: Prohibiting RC4 Cipher Suites](https://www.rfc-editor.org/rfc/rfc7465) | February 2015 | verified | 2026-12-15 |
| [NSA CNSA 2.0 advisory (Commercial National Security Algorithm Suite and Quantum Computing FAQ)](https://media.defense.gov/2022/Sep/07/2003071836/-1/-1/0/CSI_CNSA_2.0__FAQ_v2.2.PDF) | CNSA 2.0 FAQ v2.2 (October 2026) | verified | 2026-12-16 |

---
_Generated by pqcgrade. Static analysis only: no target code was executed and no network connection was made._
