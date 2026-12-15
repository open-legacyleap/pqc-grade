# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: SEC-11 exposure grade`
- TO: `### Requirement: Exposure grade`
- FROM: `### Requirement: SEC-12 strength findings`
- TO: `### Requirement: Strength findings`
- FROM: `### Requirement: SEC-13 agility and readiness grade`
- TO: `### Requirement: Crypto agility and readiness grade`


## MODIFIED Requirements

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

## REMOVED Requirements

### Requirement: Verdict values and precedence
**Reason**: Replaced by "Verdict values, precedence and ungraded inputs", which renames the scenario that carried the old rubric identifiers.
**Migration**: The verdict values, precedence and all five behaviours are unchanged; refer to "Verdict values, precedence and ungraded inputs".

## ADDED Requirements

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
