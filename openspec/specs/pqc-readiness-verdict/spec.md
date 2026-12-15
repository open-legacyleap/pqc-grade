# pqc-readiness-verdict Specification

## Purpose

Defines how scan findings become the SEC-11, SEC-12 and SEC-13 grades, the readiness verdict, the optional estimated score, and the per-profile algorithm status under the NIST and CNSA 2.0 profiles.

## Requirements

### Requirement: Exposure grade

The system SHALL compute an exposure grade from 0 to 3 from counted quantum-vulnerable asymmetric findings (RSA, ECDSA, ECDH, DH, DSA, Ed25519, X25519, Ed448, X448, EC). Grade 3 means none counted and the walk complete. Grade 2 means none on core paths, or none counted with an incomplete walk. Grade 1 means core-path use with PQC or hybrid adoption. Grade 0 means core-path use with no PQC adoption.

#### Scenario: Core classical use with no PQC
- **WHEN** RSA is used in a core-class file and no PQC or hybrid use exists anywhere
- **THEN** the exposure grade is 0

#### Scenario: Core classical use alongside adoption
- **WHEN** RSA is used in a core-class file and ML-KEM or a hybrid group is also present
- **THEN** the exposure grade is 1

#### Scenario: Only non-core or discounted classical use
- **WHEN** classical use exists only in non-core files or in test, fixture, vendored or example paths
- **THEN** the grade is 2 for non-core counted use, and discounted-only use does not lower the grade

#### Scenario: Incomplete walk
- **WHEN** no classical use was found but a counted file went unread
- **THEN** the grade is at most 2, never 3

### Requirement: Strength findings

The system SHALL report broken or legacy primitives as Red findings: MD5 or SHA-1 in security use, DES, 3DES, RC4, ECB mode, RSA below 2048 bits, and static IVs. Under the CNSA 2.0 profile it SHALL report AES-128, SHA-256 in signatures or key derivation, and P-256 as Yellow findings. A Red finding SHALL be reported under every profile.

#### Scenario: RSA-1024 key generation
- **WHEN** a source call generates an RSA key of 1024 bits
- **THEN** a Red finding `short-rsa` is recorded under both profiles

#### Scenario: AES-128 under NIST profile
- **WHEN** AES-128 is used and the profile is `nist`
- **THEN** no Yellow strength finding is raised and AES-128 appears only in the inventory

#### Scenario: AES-128 under CNSA 2.0
- **WHEN** AES-128 is used and the profile is `cnsa2`
- **THEN** a Yellow finding is recorded with the CNSA 2.0 reference

### Requirement: Crypto agility and readiness grade

The system SHALL compute an agility grade from 0 to 3 from the number of files calling crypto primitives directly (and how many are core), whether algorithm identifiers are read from configuration, the PQC path of each detected crypto library, and CBOM presence. A tree with no direct call sites and no crypto library SHALL NOT score 3.

#### Scenario: Centralized, configurable, ready
- **WHEN** at most three files call primitives, algorithms are configuration-selected and every detected library has a PQC-capable version
- **THEN** the agility grade is 3

#### Scenario: Scattered with no library path
- **WHEN** more than five files call primitives, at least one is core, and a detected library has PQC path `none` or `unknown`
- **THEN** the agility grade is 0

#### Scenario: Unknown library is not ready
- **WHEN** a detected library has no snapshot entry or no resolved version
- **THEN** its PQC path is `unknown` and it is never counted as ready

#### Scenario: Not demonstrable from absence
- **WHEN** the tree has no call sites and no crypto library
- **THEN** the agility grade is at most 2

### Requirement: Quantum-safe is withheld on incomplete evidence
The system SHALL emit `quantum-safe` only when exposure is 3, every PQC use is standard under the selected profile, there is no strength gap under that profile, and coverage has no gaps (no scope limit, no uncovered detected language). Otherwise it SHALL emit `in-transition` and state the reason.

#### Scenario: Clean scan with an uncovered language
- **WHEN** the findings would qualify for `quantum-safe` but C++ files were detected and are uncovered
- **THEN** the verdict is `in-transition` with the reason `coverage-gap`

#### Scenario: Non-standard PQC
- **WHEN** the only PQC use is a draft Kyber variant
- **THEN** the verdict is at most `in-transition`

### Requirement: Profiles
The system SHALL support profiles `nist` (default) and `cnsa2`. Under `nist` the verdict SHALL depend on exposure and agility. Under `cnsa2` it SHALL also depend on a strength grade and SHALL require a visible Category 5 parameter set (ML-KEM-1024, ML-DSA-87, or 256-bit LMS/XMSS) for a PQC use to count as standard.

#### Scenario: ML-KEM-768 under CNSA 2.0
- **WHEN** the only PQC use is ML-KEM-768 and the profile is `cnsa2`
- **THEN** it is not standard under the profile and the report notes it is below Category 5

#### Scenario: ML-KEM with no visible parameter set
- **WHEN** ML-KEM is used with no parameter set visible in source and the profile is `cnsa2`
- **THEN** the report states Category 5 could not be confirmed and does not assume it

#### Scenario: Same scan, two profiles
- **WHEN** a scan is evaluated under both profiles
- **THEN** the inventory is identical and only statuses, strength grade and verdict may differ

### Requirement: Optional estimated score
The system SHALL compute a 0 to 100 score only when requested. The score SHALL be the weighted mean of the profile's grades scaled to 100, rounded half up. When exposure is 0 the score SHALL be capped below the "high readiness" threshold defined in the standards data, and the output SHALL record `capped`, the uncapped value and the reason. A score SHALL always be labelled estimated and SHALL NOT replace the verdict as the headline.

#### Scenario: Score not requested
- **WHEN** the user does not request a score
- **THEN** no score appears in any output and the verdict is the headline

#### Scenario: Exposure zero cap
- **WHEN** exposure is 0 and the uncapped score exceeds the cap
- **THEN** the reported score equals the cap, `capped` is true and the uncapped score is shown

#### Scenario: Unranked verdict
- **WHEN** the verdict is `insufficient-data` or `no-crypto-in-source`
- **THEN** no score is produced

### Requirement: Per-algorithm inventory with profile status
The system SHALL produce an inventory with one entry per algorithm and, for PQC, per parameter set, giving counts by use (key exchange, signature, unclassified), counts by path class, standard class, and a status string and citation under the selected profile. A classical algorithm without a recorded status SHALL say so explicitly.

#### Scenario: RSA under NIST
- **WHEN** RSA findings exist and the profile is `nist`
- **THEN** the entry carries the RSA status and its IR 8547 citation from the standards data

#### Scenario: Algorithm without a status row
- **WHEN** an algorithm has no status in the standards data for the profile
- **THEN** the entry states "no status recorded for this algorithm under the profile"

### Requirement: Confidence ceiling
The system SHALL report confidence as `low` or `medium` only, and MUST NOT report `high`. Confidence SHALL be `low` unless every detected library resolved against the snapshot and no scope limit applies.

#### Scenario: Library unresolved
- **WHEN** a crypto library version could not be resolved
- **THEN** confidence is `low`

### Requirement: Optional verdict gate
The system SHALL support a minimum-verdict gate that fails the run when the ranked verdict is below the minimum. An unranked verdict SHALL pass with a warning, and fail only under a strict option.

#### Scenario: Verdict below minimum
- **WHEN** the minimum is `in-transition` and the verdict is `not-started`
- **THEN** the gate trips and the exit code is non-zero

#### Scenario: Unranked without strict
- **WHEN** the verdict is `insufficient-data` and strict is off
- **THEN** the gate passes with a warning that the verdict cannot be compared

### Requirement: Verdict values, precedence and ungraded inputs

The system SHALL emit exactly one verdict from `quantum-safe`, `in-transition`, `migration-owed`, `not-started`, `no-crypto-in-source` and `insufficient-data`. `insufficient-data` SHALL take precedence over all others. The ranked verdicts SHALL order `quantum-safe` above `in-transition` above `migration-owed` above `not-started`; the other two are unranked.

#### Scenario: Exposure or agility could not be graded
- **WHEN** either grade is unavailable, or every detected language is uncovered
- **THEN** the verdict is `insufficient-data`

#### Scenario: Nothing PQC-relevant found
- **WHEN** no classical asymmetric use and no PQC use is found, and no CNSA 2.0 strength gap applies
- **THEN** the verdict is `no-crypto-in-source`, worded as none found in scanned source

#### Scenario: PQC adopted but classical remains
- **WHEN** PQC use exists and classical asymmetric use is still counted
- **THEN** the verdict is `in-transition`

#### Scenario: Classical only, worst case
- **WHEN** no PQC use exists, exposure is 0 and agility is 1 or lower
- **THEN** the verdict is `not-started`

#### Scenario: Classical only, otherwise
- **WHEN** no PQC use exists and the not-started condition does not hold
- **THEN** the verdict is `migration-owed`

### Requirement: Grade field names

The scan result SHALL expose the three grades under `grades` as `exposure` (integer 0–3 or null), `strength` (object with `red`, `yellow` and `grade`), and `agility` (integer 0–3 or null). Output, documentation and site labels SHALL name the grades by concept — quantum exposure, primitive strength and crypto agility — and SHALL NOT carry the upstream rubric identifiers SEC-11, SEC-12 or SEC-13.

#### Scenario: JSON result carries the renamed grade keys
- **WHEN** a scan completes
- **THEN** the result's `grades` object has `exposure`, `strength` and `agility` and no `sec11Exposure`, `sec12Strength` or `sec13Agility` keys

#### Scenario: Public wording uses concept names
- **WHEN** a user reads the CLI documentation or the public site
- **THEN** the three graded indicators are called quantum exposure, primitive strength and crypto agility, with no SEC-11/SEC-12/SEC-13 identifiers
