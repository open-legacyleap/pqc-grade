# Spec Delta

## ADDED Requirements

### Requirement: Source editions stated in every format

Every report format SHALL state the standards data version and the pinned
source editions the profile relies on, with each edition's verification state,
so a reader of a human-readable report sees the same provenance a machine
reader receives from the JSON report.

#### Scenario: Markdown report lists its sources

- **WHEN** a Markdown report is produced
- **THEN** it states the standards data version and lists each pinned edition
  the profile cites with its edition and verification state

#### Scenario: HTML report lists its sources

- **WHEN** an HTML report is produced
- **THEN** it states the standards data version and lists each pinned edition
  the profile cites with its edition and verification state

#### Scenario: The three formats agree on provenance

- **WHEN** a scan produces JSON, Markdown and HTML reports from one result
- **THEN** all three name the same editions with the same verification states
