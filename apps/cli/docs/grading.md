# Grading rules and profile semantics

This document is the reviewable statement of how PQC Grade turns findings
into grades, a verdict, an optional score, and gates. Every example below is
covered by a test in `test/grading-doc.test.ts` (and the surrounding suites).

The grades are indicators, not the headline: the verdict leads, the score is
optional and always labelled estimated.

## Exposure — quantum-vulnerable asymmetric crypto (grade 0–3)

Counted findings are quantum-vulnerable asymmetric findings (RSA, ECDSA,
ECDH, DH, DSA, Ed25519, X25519, Ed448, X448, EC) in **core** or **non-core**
path classes. Test, fixture, vendored and example findings are reported but
never counted toward exposure.

| Grade | Meaning |
| --- | --- |
| 3 | none counted and the walk complete |
| 2 | none on core paths, or none counted with an incomplete walk |
| 1 | core-path use with PQC or hybrid adoption |
| 0 | core-path use with no PQC adoption |

An incomplete walk (a counted file went unread) caps the grade at 2; it is
never 3. When nothing was scanned although candidates existed, the grade is
unavailable and the verdict becomes `insufficient-data`. A truly empty tree
grades 3.

Examples:

- **E1** — core `RSA` keygen, no PQC anywhere: exposure **0**.
- **E2** — core `RSA` + `ML-KEM-768` (nist profile): exposure **1**.
- **E3** — `RSA` only under `tests/`: exposure **3** (discounted-only use
  does not lower the grade).
- **E4** — no classical use found but a counted file went unread: exposure
  **2**, never 3.

## Strength — weak and legacy primitives (Red and Yellow findings)

**Red** findings are reported under every profile: MD5 or SHA-1 in a security
context, DES, 3DES, RC4, ECB mode, RSA below 2048 bits, and static IVs.

**Yellow** findings exist only under the CNSA 2.0 profile: AES-128, SHA-256
in signatures or key derivation, and P-256. Under the NIST profile they
appear in the inventory only.

The strength grade (CNSA 2.0 only) is:

| Grade | Meaning |
| --- | --- |
| 1 | a Yellow finding or below-Category-5 PQC use on a core path |
| 2 | such findings outside core paths only |
| 3 | none |

A PQC use is *below Category 5* when it is FIPS-class but its visible
parameter set is not ML-KEM-1024, ML-DSA-87 or 256-bit LMS/XMSS (or no
parameter set is visible — never assumed). When no weak findings exist but a
detected language is uncovered or a counted file went unread, the grade is
unavailable rather than 3.

Documented deviations from the upstream reference:

- The upstream strength tally excludes P-256 ("graded as exposure"); the
  spec lists P-256 as a CNSA 2.0 Yellow strength finding, so here every
  Yellow finding counts.
- Discounted-path Yellow findings do **not** lower the strength grade: the
  path-class requirement says discounted findings must never drive a verdict
  worse than the best non-discounted outcome.

Examples:

- **E7** — core AES-128: under `nist` no Yellow finding and no strength
  grade; under `cnsa2` a Yellow finding and strength grade **1**.
- **E8** — MD5 hashing a password: Red under both profiles. MD5 as a cache
  key: suppressed and counted, no finding.

## Agility — crypto agility and PQC readiness (grade 0–3)

Inputs: the number of files calling crypto primitives directly (and how many
are core), whether algorithm identifiers are read from configuration, the PQC
path of each detected crypto library, and CBOM presence. An unknown library
is never ready.

| Grade | Rule |
| --- | --- |
| 3 | at most three call-site files, algorithms configuration-selected, and every detected library PQC-ready |
| 0 | more than five call-site files, at least one core, and a detected library with PQC path `none` or `unknown` |
| 1–2 | middle cases, by how many readiness signals are present |

A tree with no direct call sites and no crypto libraries scores at most 2
(agility is not demonstrable from absence). When nothing was scanned although
candidates existed, the grade is unavailable.

Examples:

- **E13** — 2 call-site files, configuration-selected algorithms, every
  library ready: agility **3**.
- **E14** — 7 call-site files (2 core), a library with PQC path `none`:
  agility **0**.

## Verdict

Exactly one verdict, with `insufficient-data` taking precedence over all
others. Ranked verdicts order `quantum-safe` > `in-transition` >
`migration-owed` > `not-started`; `no-crypto-in-source` and
`insufficient-data` are unranked.

1. **insufficient-data** — either exposure or agility could not be graded, or
   every detected language is uncovered.
2. **no-crypto-in-source** — no classical asymmetric use and no PQC use, and
   no CNSA 2.0 strength gap. Worded as "none found in scanned source"; it is
   not evidence that no cryptography is used. Under CNSA 2.0 a strength gap
   makes this `migration-owed` instead.
3. **in-transition** — PQC use exists and classical asymmetric use is still
   counted, or quantum-safe is withheld (below).
4. **not-started** — no PQC use, exposure 0, agility 1 or lower.
5. **migration-owed** — no PQC use and the not-started condition does not
   hold.

**quantum-safe is withheld** unless all of: exposure 3, every PQC use is
standard under the profile, no strength gap under the profile, and coverage
has no gaps (no scope limit, no uncovered detected language). The withheld
reason is stated: `coverage-gap`, `non-standard-pqc`, `strength-gap`,
`classical-remains` or `incomplete-walk`.

Examples:

- **E5** — ML-KEM-1024 only, CNSA 2.0, full coverage, no strength gap:
  **quantum-safe**.
- **E6** — ML-KEM-768 only, CNSA 2.0: below Category 5, so at most
  **in-transition** (reason includes `strength-gap`).
- **E9** — findings that would qualify for quantum-safe, but C++ files were
  detected and are uncovered: **in-transition** with reason `coverage-gap`.
- **E11** — every detected language uncovered: **insufficient-data**.

## Profiles

- **nist** (default): the verdict depends on exposure and agility. Strength
  findings are reported but do not join the verdict.
- **cnsa2**: the verdict also depends on the strength grade, and a PQC use
  counts as standard only with a visible Category 5 parameter set
  (ML-KEM-1024, ML-DSA-87, or 256-bit LMS/XMSS). A use with no visible
  parameter set is not assumed standard.

The same scan evaluated under both profiles produces an identical inventory;
only statuses, the strength grade and the verdict may differ.

## Optional estimated score

Computed only when requested, and only for ranked verdicts. The score is the
weighted mean of the profile's grades scaled to 0–100, rounded half up.
Weights are equal — a stated convention, not a standard. Under NIST the mean
covers exposure and agility; under CNSA 2.0 it covers exposure, the strength
grade and agility (an unavailable strength grade averages as 3, as in the
upstream reference).

When exposure is 0 the score is capped below the high-readiness threshold
(60) defined in `data/standards/scoring.json`: the cap is **40**, with its
rationale recorded there. The output records `capped`, the uncapped value
and the reason. The score is always labelled estimated and never replaces
the verdict as the headline.

Examples:

- **E10** — exposure 0, agility 3 (nist): uncapped 50, capped to **40**.

## Confidence and basis

Confidence is `low` or `medium` only — never `high`. It is `low` unless
every detected library resolved against the snapshot and no scope limit
applies. The verdict, grades and agility are marked estimated unless derived
solely from measured facts (a scan whose verdict-relevant findings are all
parsed key material can be measured).

## Gates

- **Minimum verdict** (`--min-verdict`): fails when the ranked verdict is
  below the minimum. An unranked verdict passes with a warning, and fails
  only under `--strict`.
- **Fail on severity** (`--fail-on red|yellow`): fails when unsuppressed Red
  findings exist in non-discounted path classes; `yellow` also includes Red
  findings. Suppressed findings are listed with reasons and never silently
  dropped.

Examples:

- **E12** — verdict `insufficient-data` with `--min-verdict in-transition`
  and no strict flag: the gate passes with a warning; with `--strict` it
  trips.

## Not graded, not claimed

Surfaces never examined in v1: runtime TLS negotiation, HSM- or CDN-
terminated crypto, compiled binaries, transitive dependency code, database
and message-queue stored data, browser and client-side crypto, container and
cloud provider configuration. Uncovered languages are always disclosed.
"No crypto" is worded as "none found in scanned source".