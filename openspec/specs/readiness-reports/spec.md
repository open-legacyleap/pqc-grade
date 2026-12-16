# readiness-reports Specification

## Purpose

Defines the JSON, Markdown and HTML reports and the PQC Grade badge, including the evidence, coverage and measured-versus-estimated statements every output must carry.

## Requirements

### Requirement: Three report formats from one result
The system SHALL produce JSON, Markdown and HTML reports from a single scan result. The three SHALL contain the same verdict, grades, inventory, findings and coverage statements.

#### Scenario: Same facts everywhere
- **WHEN** a scan produces all three reports
- **THEN** the verdict, profile and finding counts are identical across them

### Requirement: Inventory-first report layout
Reports SHALL present, in order: verdict with profile and reason, coverage and not-examined, per-algorithm inventory with status, findings ordered Red then Yellow then quantum-vulnerable then PQC, and agility details. The score, when requested, SHALL appear after the verdict and be labelled estimated.

#### Scenario: Report order
- **WHEN** a Markdown report is opened
- **THEN** the verdict and coverage appear before the findings list

### Requirement: Evidence per finding
Each reported finding SHALL show file, line, rule id, path class, basis and its standards citation.

#### Scenario: Red finding
- **WHEN** an MD5 finding is listed
- **THEN** it shows file and line, rule id, path class, basis `estimated` and the citation

### Requirement: Measured and estimated stated
Every report SHALL include a section stating which results are measured and which are estimated, and SHALL mark the verdict, grades and agility as estimated unless derived solely from measured facts.

#### Scenario: Verdict basis
- **WHEN** a verdict relies on regex call-site findings
- **THEN** the report states the verdict is estimated

### Requirement: Honest empty and unseen results
When the inventory is empty, reports SHALL say that is not evidence that no cryptography is used. They SHALL list the not-examined surfaces on every run regardless of result.

#### Scenario: Clean tree
- **WHEN** the verdict is `no-crypto-in-source`
- **THEN** the report says none was found in scanned source and lists what was not scanned

### Requirement: Baseline comparison
The system SHALL support comparing a scan against a previous JSON result and report added, removed and changed findings and any verdict change.

#### Scenario: New Red finding
- **WHEN** a finding exists now that was absent from the baseline
- **THEN** the comparison lists it as added

### Requirement: Suppressions file
The system SHALL read an optional suppressions file naming rule and path, each with a mandatory reason. Suppressed findings SHALL remain listed as suppressed with the reason, and SHALL NOT be silently dropped from totals.

#### Scenario: Suppression without reason
- **WHEN** a suppression entry has no reason
- **THEN** the run fails with an error naming the entry

### Requirement: Badge content and refusal
The badge SHALL be a self-contained SVG stating the verdict, the profile, the scan month, and coverage. The system SHALL refuse to write a badge for `insufficient-data` or when no scan result exists, printing the reason on stderr.

#### Scenario: Badge for in-transition
- **WHEN** the verdict is `in-transition` under `nist`
- **THEN** the SVG states `in-transition`, `NIST` and the scan month

#### Scenario: Insufficient data
- **WHEN** the verdict is `insufficient-data`
- **THEN** no badge file is written and stderr states why

### Requirement: Badge makes no overclaim
The badge SHALL NOT state `quantum-safe` unless the verdict is `quantum-safe`, and SHALL state the verdict is for scanned source. It MUST NOT use any third-party name, logo or link to a third-party product.

#### Scenario: Badge text
- **WHEN** a badge is generated
- **THEN** its accessible text states the verdict, profile, month and that coverage is limited to scanned source

### Requirement: Reports never alter the result
Generating a report, badge or CBOM SHALL NOT change the scan result, verdict or exit code.

#### Scenario: Badge write fails
- **WHEN** the badge path is not writable
- **THEN** the error is printed and the verdict and exit code are unchanged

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
