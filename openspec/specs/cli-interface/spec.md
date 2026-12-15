# cli-interface Specification

## Purpose

Defines the `pqcgrade` command-line interface: commands, options, exit codes, and the safety and distribution properties users rely on when running it locally or in CI.

## Requirements

### Requirement: Scan command
The CLI SHALL provide `pqcgrade scan <path>` that scans a local directory and writes outputs to an output directory. Options SHALL select the profile (`nist` default, `cnsa2`), request a score, and request the CBOM, HTML, Markdown, JSON and badge outputs.

#### Scenario: Default scan
- **WHEN** the user runs `pqcgrade scan ./repo`
- **THEN** the verdict and coverage summary print to stdout and the JSON report is written to the output directory

#### Scenario: Profile selection
- **WHEN** the user passes `--profile cnsa2`
- **THEN** the run evaluates under CNSA 2.0 and every output names that profile

#### Scenario: Invalid profile
- **WHEN** the user passes an unknown profile name
- **THEN** the run exits with the usage error code and lists the valid profiles

### Requirement: Exit codes
The CLI SHALL exit 0 on a completed scan with no tripped gate, 1 when a gate trips, 2 on a usage error or invalid input, and 3 on an internal failure. A scan whose verdict is `insufficient-data` SHALL exit 0 unless a strict option is set.

#### Scenario: Gate trip
- **WHEN** a minimum-verdict gate trips
- **THEN** the exit code is 1 and outputs are still written

#### Scenario: Missing path
- **WHEN** the scan path does not exist
- **THEN** the exit code is 2 with a message naming the path

### Requirement: Fail-on-severity gate
The CLI SHALL support failing the run when any unsuppressed Red finding exists, and optionally Yellow findings, in non-discounted path classes.

#### Scenario: Red finding in core path
- **WHEN** `--fail-on red` is set and a Red finding exists in a core file
- **THEN** the exit code is 1

#### Scenario: Red finding only in tests
- **WHEN** `--fail-on red` is set and Red findings exist only under `tests/`
- **THEN** the exit code is 0

### Requirement: Local paths only in v1
The CLI SHALL scan local paths only. It MUST NOT clone, fetch or download repositories.

#### Scenario: URL given as path
- **WHEN** the user passes a git URL as the path
- **THEN** the run exits with the usage error code stating that only local paths are supported

### Requirement: Explicit network commands
The only CLI command that may use the network SHALL be the snapshot refresh command, which SHALL announce this before any request. All other commands MUST work with networking disabled.

#### Scenario: Offline scan
- **WHEN** a scan runs on a machine with no network access
- **THEN** it completes normally

### Requirement: Machine-readable and quiet modes
The CLI SHALL support printing the JSON result to stdout and a quiet mode that prints only the verdict line. Diagnostics SHALL go to stderr.

#### Scenario: JSON to stdout
- **WHEN** the user requests JSON on stdout
- **THEN** stdout contains only valid JSON and diagnostics appear on stderr

### Requirement: Zero runtime dependencies and provenance
The published package SHALL have no runtime dependencies, SHALL require Node 20 or later, SHALL be published with npm provenance, and SHALL be licensed Apache-2.0 with its NOTICE included.

#### Scenario: Package manifest
- **WHEN** the package manifest is inspected
- **THEN** it lists no runtime dependencies and the license `Apache-2.0`

### Requirement: Licence and attribution files
The repository and package SHALL include LICENSE, a NOTICE crediting upstream by name, and a ledger listing each file that contains ported material, with SPDX identifiers and a modification statement in each such file. No file SHALL use the upstream product's logo, marketing text, or link to its assessment or call to action.

#### Scenario: Ported file
- **WHEN** a source file contains material ported from upstream
- **THEN** its header states Apache-2.0, names the upstream project and states it was modified, and the ledger lists the file

#### Scenario: Brand search
- **WHEN** the release check searches the repository for the upstream product name
- **THEN** matches appear only in NOTICE and the ledger
