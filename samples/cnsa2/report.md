# PQC Grade report

**Verdict:** in-transition (profile: cnsa2)
**Reason:** coverage-gap; non-standard-pqc; strength-gap; classical-remains
**Confidence:** low · **Basis:** estimated
**Score:** 33/100 (estimated)

Scan time: 2026-12-15T19:00:25.484Z · Target: /Users/achalaggarwal/Code/element5/pqcgrade/apps/cli/test/fixtures/e2e-target
Standards data: 2026-12-15 · PQC snapshot: pqcgrade-pqc-2026.12-2 (2026-12-15)

## Coverage

- Files scanned: 9 of 9 candidates
- Scope limited: no
- Uncovered languages: cpp (1)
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
| RSA | classical-asymmetric | — | 0 | 3 | 6 | 9 | 0 | 0 | Quantum-vulnerable. Deprecated after 2030 and disallowed after 2035 under NIST standards and guidelines. | NIST IR 8547 Table 2 and Table 4 |
| SHA-1 | hash | — | 0 | 0 | 3 | 3 | 0 | 0 | Deprecated for all remaining technical applications; disallowed in FIPS-validated cryptographic modules after 2030. | NIST IR 8547 Table 8, note 4 |
| SHA-256 | hash | — | 0 | 0 | 3 | 3 | 0 | 0 | Approved (collision category 2). Use in signatures or key derivation is a Yellow strength finding under CNSA 2.0. | NIST IR 8547 Table 8 |
| ECDH | classical-asymmetric | — | 2 | 0 | 0 | 0 | 2 | 0 | Quantum-vulnerable. Deprecated after 2030 and disallowed after 2035. Use on P-256 is additionally a Yellow strength finding under CNSA 2.0. | NIST IR 8547 Table 4 |
| ECDSA | classical-asymmetric | — | 0 | 0 | 2 | 2 | 0 | 0 | Quantum-vulnerable. Deprecated after 2030 and disallowed after 2035. Use on P-256 is additionally a Yellow strength finding under CNSA 2.0. | NIST IR 8547 Table 2 |
| ML-KEM | pqc-kem | ML-KEM-768 | 0 | 0 | 2 | 0 | 2 | 0 | Approved (FIPS 203). Under CNSA 2.0 only ML-KEM-1024 (category 5) counts as standard; ML-KEM-512 and ML-KEM-768 are below Category 5. | NIST IR 8547 Table 5 |
| P-256 | classical-asymmetric | — | 0 | 0 | 2 | 2 | 0 | 0 | no status recorded for this algorithm under the profile | — |
| AES-256 | block-cipher | — | 0 | 0 | 1 | 1 | 0 | 0 | Approved. AES-256 is category 5. AES-128 (category 1) is a Yellow strength finding under CNSA 2.0. | NIST IR 8547 Table 6 |
| IV | other | — | 0 | 0 | 1 | 1 | 0 | 0 | no status recorded for this algorithm under the profile | — |

## Findings

### Red (4)

| File:line | Rule | Algorithm | Path class | Basis | Citation |
| --- | --- | --- | --- | --- | --- |
| `java/src/main/java/com/acme/TokenSigner.java:16` | java-sha1 | SHA-1 | core | estimated | NIST IR 8547 Table 8, note 4 (October 2026) |
| `py/app/login.py:6` | py-sha1 | SHA-1 | core | estimated | NIST IR 8547 Table 8, note 4 (October 2026) |
| `src/auth/token.ts:18` | js-sha1 | SHA-1 | core | estimated | NIST IR 8547 Table 8, note 4 (October 2026) |
| `src/auth/token.ts:22` | js-static-iv | IV | core | estimated | NIST SP 800-38A Sections 6.2 and 6.5 (December 2001) |

### Yellow (5)

| File:line | Rule | Algorithm | Path class | Basis | Citation |
| --- | --- | --- | --- | --- | --- |
| `go/internal/tls/server.go:13` | p256 | P-256 | core | estimated | NSA CNSA 2.0 advisory Elliptic curve requirements (unknown) |
| `go/internal/tls/server.go:20` | p256 | P-256 | core | estimated | NSA CNSA 2.0 advisory Elliptic curve requirements (unknown) |
| `java/src/main/java/com/acme/TokenSigner.java:11` | java-sha256-sig | SHA-256 | core | estimated | NSA CNSA 2.0 advisory Hash requirements (unknown) |
| `src/auth/token.ts:10` | jwt-sha256 | SHA-256 | core | estimated | NSA CNSA 2.0 advisory Hash requirements (unknown) |
| `src/auth/token.ts:14` | jwt-sha256 | SHA-256 | core | estimated | NSA CNSA 2.0 advisory Hash requirements (unknown) |

### Quantum-vulnerable (13)

| File:line | Rule | Algorithm | Path class | Basis | Citation |
| --- | --- | --- | --- | --- | --- |
| `go/internal/tls/server.go:4` | go-import-classical | ECDSA | core | estimated | NIST IR 8547 Table 2 and Table 4 (October 2026) |
| `go/internal/tls/server.go:7` | go-import-classical | RSA | core | estimated | NIST IR 8547 Table 2 and Table 4 (October 2026) |
| `go/internal/tls/server.go:12` | go-classical | RSA | core | estimated | NIST IR 8547 Table 2 and Table 4 (October 2026) |
| `go/internal/tls/server.go:13` | go-classical | ECDSA | core | estimated | NIST IR 8547 Table 2 and Table 4 (October 2026) |
| `infra/kms.tf:2` | iac-key-spec | RSA | core | estimated | NIST IR 8547 Table 2 and Table 4 (October 2026) |
| `java/src/main/java/com/acme/TokenSigner.java:6` | java-keypair | RSA | core | estimated | NIST IR 8547 Table 2 and Table 4 (October 2026) |
| `java/src/main/java/com/acme/TokenSigner.java:11` | java-signature | RSA | core | estimated | NIST IR 8547 Table 2 (October 2026) |
| `py/app/login.py:10` | py-keypair | RSA | core | estimated | NIST IR 8547 Table 2 and Table 4 (October 2026) |
| `src/auth/token.ts:6` | js-keypair | RSA | core | estimated | NIST IR 8547 Table 2 and Table 4 (October 2026) |
| `src/auth/token.ts:10` | jwt-asym-alg | RSA | core | estimated | NIST IR 8547 Table 2 (October 2026) |
| `src/auth/token.ts:14` | jwt-asym-alg | RSA | core | estimated | NIST IR 8547 Table 2 (October 2026) |
| `deploy/nginx/site.conf:4` | tls-groups | ECDH | non-core | estimated | NIST IR 8547 Table 4 (October 2026) |
| `deploy/nginx/site.conf:5` | tls-ciphers-kex | ECDH | non-core | estimated | NIST IR 8547 Table 4 (October 2026) |

### PQC (2)

| File:line | Rule | Algorithm | Path class | Basis | Citation |
| --- | --- | --- | --- | --- | --- |
| `src/kem/pq.ts:2` | js-pqc | ML-KEM (ML-KEM-768) | non-core | estimated | NIST IR 8547 Table 3 and Table 5 (October 2026) |
| `src/kem/pq.ts:4` | js-pqc | ML-KEM (ML-KEM-768) | non-core | estimated | NIST IR 8547 Table 3 and Table 5 (October 2026) |

### Inventory and agility signals (1)

| File:line | Rule | Algorithm | Path class | Basis | Citation |
| --- | --- | --- | --- | --- | --- |
| `src/auth/token.ts:22` | inv-aes-256 | AES-256 | core | estimated | NIST IR 8547 Table 6 (October 2026) |

### Suppressed (0)

_None._

### Hybrid credits (0)

_None._

## Agility

- Direct call-site files: 5 (4 core)
- Configuration-selected algorithms: no
- CBOM present: no
- Libraries:
  - npm/@peculiar/webcrypto@1.5.0 — PQC path: unknown
  - npm/crypto-js@4.2.0 — PQC path: unknown

## Measured and estimated

- Findings: 0 measured (parsed structures), 25 estimated (pattern matches).
- The verdict, grades and agility are estimated (derived from pattern-matched findings).
- Path classes are estimated (a naming heuristic).

---
_Generated by pqcgrade. Static analysis only: no target code was executed and no network connection was made._
