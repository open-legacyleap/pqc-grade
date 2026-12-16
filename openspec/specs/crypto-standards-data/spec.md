# crypto-standards-data Specification

## Purpose

Defines the cited, versioned standards data (algorithm status tables, strength rules, library PQC snapshot) that every verdict and status string is derived from, and how that data is verified and refreshed without implicit network access.

## Requirements

### Requirement: Every status and rule row is cited
Each algorithm status row, strength rule and detection rule SHALL carry a citation naming the document, section or table, edition and retrieval date. The project SHALL fail its test suite when any such row lacks a citation.

#### Scenario: Row without citation
- **WHEN** a status row is added with no document or section
- **THEN** the test suite fails and names the row

#### Scenario: Status shown with citation
- **WHEN** a report prints a status string for RSA under `nist`
- **THEN** the citation from the data row is printed with it

### Requirement: Pinned standard editions
The data SHALL record the exact edition of each source it relies on, covering at least FIPS 203, FIPS 204, FIPS 205, NIST SP 800-208, FIPS 186-5, NIST IR 8547 and the CNSA 2.0 advisory. A release MUST NOT ship while any pinned edition is marked unverified.

#### Scenario: Unverified edition at release
- **WHEN** a source's edition is marked `unverified` and a release is prepared
- **THEN** the release check fails

#### Scenario: Edition shown in output
- **WHEN** a report is produced
- **THEN** it states the data version and the profile's source editions

### Requirement: Rules are data, not code
Detection rules (patterns, algorithm normalization targets, severity, weakness kind, language or surface) SHALL be stored as declarative data files separate from the evaluation logic, so a rule can be reviewed against its citation without reading engine code.

#### Scenario: Rule review
- **WHEN** a reviewer opens a rule file
- **THEN** each rule shows its id, surface, pattern, resulting algorithm, severity and citation in one entry

### Requirement: Fixture corpus per rule
Every rule SHALL have at least one positive and one negative fixture. Rules for a language SHALL NOT be enabled in a release until that language's fixture set passes, including known false-positive cases such as non-security MD5 use.

#### Scenario: Rule with no negative fixture
- **WHEN** a rule has a positive fixture and no negative fixture
- **THEN** the fixture check fails

#### Scenario: Language below gate
- **WHEN** a language's fixtures do not all pass
- **THEN** that language is reported as uncovered in the built output

### Requirement: Library PQC snapshot
The tool SHALL ship a vendored snapshot mapping crypto libraries per ecosystem to the first release exposing ML-KEM, ML-DSA, SLH-DSA or a hybrid group through the public API, or to `none`. Each entry SHALL carry a source URL. A library absent from the snapshot SHALL resolve to `unknown`.

#### Scenario: Locked version at or above the minimum
- **WHEN** a locked library version is at or above its snapshot minimum
- **THEN** its PQC path is `ready`

#### Scenario: Locked version below the minimum
- **WHEN** a locked library version is below its snapshot minimum
- **THEN** its PQC path is `upgrade-required`

#### Scenario: Library not in snapshot
- **WHEN** a crypto library is detected that the snapshot does not list
- **THEN** its PQC path is `unknown`

### Requirement: Snapshot refresh is explicit
The snapshot SHALL be updated only by a dedicated refresh command that states it uses the network, or by shipping a new release. A scan SHALL never refresh it. The snapshot version and data date SHALL appear in every report.

#### Scenario: Scan with stale snapshot
- **WHEN** the snapshot is older than 180 days at scan time
- **THEN** the scan still works offline and the report warns the snapshot is stale

#### Scenario: Refresh command
- **WHEN** the user runs the refresh command
- **THEN** the command announces network use before any request

### Requirement: Supported library ecosystems
Library detection SHALL cover manifests and lockfiles for npm, PyPI, Maven or Gradle, and Go modules. Other ecosystems SHALL be reported as not examined.

#### Scenario: Cargo manifest present
- **WHEN** a `Cargo.toml` exists and Rust is not enabled
- **THEN** libraries from it are not resolved and the ecosystem is listed as not examined

### Requirement: Edition pins record the document checked

Each edition pin SHALL record a URL that addresses the specific document
relied on, a retrieval date, and a verification note stating what was read and
what remains unchecked. A site root or landing page SHALL NOT stand in for the
document itself.

#### Scenario: Pin addresses its document

- **WHEN** an edition pin is inspected
- **THEN** its recorded URL addresses that document rather than a site root,
  and its note states which part of the document was checked

#### Scenario: Verification route is stated

- **WHEN** a pin's edition was reached indirectly, for example through a text
  extraction of the primary file rather than a direct fetch
- **THEN** its note states that route and does not present the edition as
  confirmed by an uninterrupted primary retrieval

#### Scenario: Unchecked pin stays marked

- **WHEN** a pin has not been checked against its document
- **THEN** it is recorded as unverified and the release gate continues to fail
