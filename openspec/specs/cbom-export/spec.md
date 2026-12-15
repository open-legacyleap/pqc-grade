# cbom-export Specification

## Purpose

Defines the CycloneDX 1.6 cryptographic bill of materials PQC Grade exports from a scan: its contents, determinism, validity and honesty about incompleteness.

## Requirements

### Requirement: CycloneDX 1.6 output
The system SHALL write a CycloneDX 1.6 JSON document when a CBOM path is requested. The document MUST validate offline against the CycloneDX 1.6 JSON schema shipped with the tool.

#### Scenario: Schema validation
- **WHEN** a CBOM is written
- **THEN** it validates against the bundled CycloneDX 1.6 schema with no network access

### Requirement: Algorithm assets
Each distinct algorithm, parameter set and use SHALL be one `cryptographic-asset` component of asset type `algorithm`, with primitive derived from use (signature, key-agree, kem, block-cipher, hash, mac, kdf, or unknown). Parameter set and curve SHALL be included only when visible in source and MUST NOT be guessed.

#### Scenario: Visible parameter set
- **WHEN** a finding names `ML-KEM-768`
- **THEN** the asset has primitive `kem` and parameter set identifier `768`

#### Scenario: No visible parameter set
- **WHEN** ML-KEM is used with no parameter set in source
- **THEN** the asset omits the parameter set

### Requirement: Occurrences are complete
Every occurrence of an asset SHALL be listed with file and line, sorted, with its path class in additional context. No occurrence SHALL be dropped for length.

#### Scenario: Many occurrences
- **WHEN** RSA appears 500 times
- **THEN** all 500 occurrences are listed

### Requirement: Key material and protocol assets
A committed key or certificate SHALL be recorded as related crypto material or certificate asset carrying algorithm, size and file only. A TLS or SSH configuration SHALL be recorded as a protocol asset referencing the algorithms it configures, with a hybrid group also referencing its classical half.

#### Scenario: Committed certificate
- **WHEN** a certificate file is scanned
- **THEN** the CBOM has no certificate body, subject or serial number

### Requirement: Library components
Each detected crypto library SHALL be a library component with package URL, resolved version where known, and its PQC path from the snapshot.

#### Scenario: Unresolved version
- **WHEN** a library version cannot be resolved
- **THEN** the component records the PQC path `unknown` and no version

### Requirement: Determinism
For identical scan input and options, the CBOM SHALL be byte-identical. The serial number SHALL be a name-based UUID derived from scan content, the timestamp SHALL be the scan time, and all lists SHALL be sorted.

#### Scenario: Re-run with fixed scan time
- **WHEN** the same tree is scanned twice with the same fixed scan time
- **THEN** the two CBOM files are byte-identical

### Requirement: Own namespace and self-exclusion
The CBOM SHALL identify the tool as `pqcgrade` and use a `pqcgrade:` property namespace. A CBOM produced by PQC Grade MUST NOT count as a CBOM present when a later scan evaluates agility.

#### Scenario: Re-scan of own output
- **WHEN** a tree contains a CBOM whose tool metadata names `pqcgrade`
- **THEN** it is listed as excluded and agility does not gain CBOM credit

#### Scenario: Third-party CBOM
- **WHEN** a tree contains a CycloneDX document with cryptographic-asset components from another tool
- **THEN** CBOM presence is true

### Requirement: Incompleteness stated in the CBOM
The CBOM SHALL record in its metadata the rule data version, covered and uncovered languages, surfaces not examined, and whether the walk was truncated. A truncated walk SHALL state the inventory is a lower bound.

#### Scenario: Truncated walk
- **WHEN** the scan was scope-limited
- **THEN** the CBOM metadata states the inventory is a lower bound
