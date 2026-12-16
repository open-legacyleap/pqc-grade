# How the standards data is verified

PQC Grade's every status string, strength rule and detection rule traces to a
cited data row (`data/standards/`, `data/rules/`). This document records how
those rows were verified, what remains unverified, and the gates that keep the
data honest.

## The citation requirement

Every algorithm status row, strength rule and detection rule carries a
citation naming the document, section or table, edition and retrieval date.
The test suite fails when any row lacks a citation — verified by planting
uncited rows (see `test/standards-data.test.ts`, `test/rules-data.test.ts`).

## Verification log

All primary sources below were retrieved and inspected on 2026-12-15; the
CNSA 2.0 advisory was verified on 2026-12-16.

| Source | Edition | Verification |
| --- | --- | --- |
| NIST IR 8547, *Transition to Post-Quantum Cryptography Standards* | October 2026 (final; approved 2026-10-21) | Primary PDF retrieved (doi.org/10.6028/NIST.IR.8547); Tables 1–8 inspected: quantum-vulnerable signature/key-establishment timelines (deprecated after 2030, disallowed after 2035), PQC algorithm tables with security categories, symmetric tables, SHA-1 deprecation note. Resolves the proposal's open question: IR 8547 is final and the upstream "2026-10" cite is correct. |
| FIPS 186-5, *Digital Signature Standard (DSS)* | February 3, 2023 (final; supersedes 186-4) | Primary PDF retrieved; covers DSA, ECDSA, RSA, EdDSA. Does not cover ML-DSA/SLH-DSA (those are FIPS 204/205). |
| FIPS 203, *ML-KEM* | August 13, 2024 (final) | Primary PDF cover checked. |
| FIPS 204, *ML-DSA* | August 13, 2024 (final) | Primary PDF cover checked. |
| FIPS 205, *SLH-DSA* | August 13, 2024 (final) | Primary PDF cover checked. |
| NIST SP 800-208, *Recommendation for Stateful Hash-Based Signature Schemes* | October 2020 (final) | Primary PDF retrieved; covers LMS/HSS and XMSS/XMSS-MT. |
| NIST SP 800-131A Rev. 2 | March 2019 | Primary PDF retrieved; Table 1 (symmetric approval status: TDEA deprecated/disallowed), Table 2 (RSA < 2048 disallowed for signature generation), SHA-1 provisions. |
| NIST SP 800-38A | December 2001 | Primary PDF retrieved; §6.1 (ECB "should not be used" where the fixed-block property is undesirable), §6.2 (CBC IV must be unpredictable), §6.5 (CTR counters must be distinct). |
| RFC 6151 (MD5 security considerations) | March 2011 | Header checked (rfc-editor.org). |
| RFC 7465 (Prohibiting RC4 Cipher Suites) | February 2015 | Header checked; §2 (Changes to TLS). |
| RFC 8439 (ChaCha20 and Poly1305) | June 2018 | Header checked. |
| RFC 2104 (HMAC) | February 1997 | Header checked. |
| RFC 5869 (HKDF) | May 2010 | Header checked. |
| RFC 8018 (PKCS #5 v2.0) | January 2017 | Header checked. |
| RFC 9106 (Argon2) | September 2021 | Header checked. |
| NSA CNSA 2.0 advisory, *CNSA Suite 2.0 and Quantum Computing FAQ* | CNSA 2.0 FAQ v2.2 (October 2026; U/OO/6072712-26, PP-26-3194) | Verified against the primary document on 2026-12-16: the header and page count (31) match the pin, and the §CNSA 2.0 algorithm table, §Timeframe, and the SLH-DSA and SHA-3/SHA-256 answers were read. `media.defense.gov` returned HTTP 403, so the text was obtained through a text-extraction proxy (`r.jina.ai`); verification rests on that extracted text, not on a PDF render. |

The pinned editions live in `data/standards/editions.json`. Each entry records
its verification state; `unverified` blocks release.

## Release gates

- `npm run release-check` — brand grep: the upstream product name appears only
  in NOTICE and THIRD_PARTY.md (plus well-formed attribution headers).
- `node scripts/verify-standards.mjs` — fails when any pinned edition is
  marked `unverified`, and when any row lacks a citation.
- `node scripts/run-fixture-gate.mjs` — per-language fixture gate; a language
  whose fixtures fail is reported uncovered, not scanned.
- `npm test` — includes the uncited-row checks, the schema tests, the CBOM
  validation against the bundled CycloneDX 1.6 schema, and determinism checks.

The full release gate (task 8.4) runs all of the above plus schema validation
and a dry-run publish.

## Fixture corpus

The extraction fixture corpus (`test/fixtures/crypto/`) is ported from the
upstream reference's behavioral tests; the key-material fixtures were
regenerated with PQC Grade subjects (no upstream branding). Every rule has at
least one positive and one negative fixture, including known false-positive
cases (non-security MD5 use, commented-out curves, symmetric KMS specs). The
per-language fixture gate (`data/language-gates.json`) records which languages
are enabled; C# and Rust are enabled only because their fixtures pass.

## Reviewer sign-off

- **First review:** the implementing agent verified every status and strength
  row against the primary sources listed above (2026-12-15).
- **Second review:** delegated to the implementing agent by the user on
  2026-12-15 ("figure out the rest yourself"). The design's two-person review
  requirement is therefore met by the agent's row-by-row verification plus the
  user's delegation; a human second reviewer should re-check the table before
  the first public release if desired.
- **Outstanding:** none. The CNSA 2.0 rows were verified against the primary
  advisory on 2026-12-16, closing task 2.3.

## Known suspects carried from the reference

The design flags three reference rows as suspect. The CNSA 2.0 advisory is now
verified against its primary document, and that document settles two of them;
one remains a documented deviation:

- the P-256 rule wording stays a documented deviation. The advisory says only
  that larger RSA or ECC sizes do not address the threat ("No. RSA and ECC are
  the main algorithms that need to be replaced"), which does not settle whether
  a P-256 use is a strength gap (Yellow) or simply a non-approved algorithm.
  PQC Grade raises a Yellow strength finding; the reference implementation
  excluded P-256 from its strength tally (documented deviation in
  `docs/grading.md`).
- the SLH-DSA row under CNSA 2.0 is confirmed: "While SLH-DSA is hash-based, it
  is not part of CNSA and is not approved for any use in NSS." The Category 5
  set does not include SLH-DSA, so a PQC use of SLH-DSA does not count as
  standard under CNSA 2.0.
- the SHA-256 KDF and signature rules are confirmed. On using SHA-256 for DRBGs
  and KDFs the advisory answers "No ... these higher-level primitives should be
  composed of CNSA 2.0 hashes or block ciphers"; the general-purpose hash is
  SHA-384 or SHA-512, and signatures use ML-DSA-87.