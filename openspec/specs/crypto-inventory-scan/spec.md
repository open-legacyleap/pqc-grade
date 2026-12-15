# crypto-inventory-scan Specification

## Purpose

Defines how PQC Grade statically walks a directory tree and produces an inventory of cryptographic findings, each with a path class, a measured or estimated basis, and an explicit disclosure of what was not scanned.

## Requirements

### Requirement: Static, offline, non-executing scan
The scanner SHALL read files as data only. It MUST NOT execute, import, build or install anything from the scanned tree, MUST NOT open network connections unless the user invoked an explicitly network-using command, and MUST NOT follow a symlink that resolves outside the scan root.

#### Scenario: Target contains an executable build script
- **WHEN** the scanned tree contains a `Makefile`, `package.json` scripts or a `setup.py`
- **THEN** none of them is run and the scan completes using file contents only

#### Scenario: Symlink escapes the root
- **WHEN** a symlink inside the tree points to a path outside the scan root
- **THEN** the target is not read and the link is listed under skipped files with reason `symlink-outside-root`

#### Scenario: Default scan makes no network call
- **WHEN** a user runs `pqcgrade scan` with default options
- **THEN** no network connection is attempted

### Requirement: Surfaces covered in v1
The scanner SHALL examine source files in the supported languages, TLS and SSH configuration files, committed certificates and public or private key files, and infrastructure-as-code key specifications (Terraform, CloudFormation, Bicep). It SHALL treat all other surfaces as not examined.

#### Scenario: Source call site found
- **WHEN** a supported-language file calls a classical asymmetric primitive such as an RSA key generator
- **THEN** the inventory records a finding with algorithm, use, file, line and rule id

#### Scenario: TLS configuration lists classical groups
- **WHEN** an nginx or OpenSSL configuration sets a key-exchange group list containing `X25519` and `prime256v1`
- **THEN** the inventory records one finding per classical group

#### Scenario: Committed certificate
- **WHEN** the tree contains a PEM or DER certificate with an RSA 2048-bit public key
- **THEN** the inventory records algorithm `RSA`, key size 2048, the file and line, with basis `measured`

#### Scenario: KMS key spec in Terraform
- **WHEN** a `.tf` file declares `customer_master_key_spec = "RSA_2048"`
- **THEN** the inventory records an `RSA` finding of kind `iac-key-spec`

### Requirement: Supported languages and uncovered-language disclosure
The scanner SHALL apply source rules to JavaScript/TypeScript, Python, Java/Kotlin and Go. It SHALL detect, by file extension, source files in other languages and list those languages as uncovered rather than silently ignoring them.

#### Scenario: Tree contains C++ source
- **WHEN** the tree contains `.cpp` files and no rules exist for C++
- **THEN** the coverage section lists `cpp` as an uncovered language with its file count

#### Scenario: Stretch language not yet enabled
- **WHEN** a language is implemented but has not passed its fixture gate
- **THEN** it is reported as uncovered, not scanned

### Requirement: No secrets or key bytes in output
The scanner MUST NOT retain or emit private key bytes, certificate bodies, certificate subject names, or literal IV, key or nonce values. A finding SHALL carry only algorithm, key size or parameter set, file, line, rule id, path class and basis.

#### Scenario: Private key committed to the repository
- **WHEN** a PEM private key file is present
- **THEN** the inventory records its algorithm and size and no key material appears in any output format

#### Scenario: Static IV literal
- **WHEN** a rule detects a hard-coded IV
- **THEN** the finding records the location and rule id and omits the literal value

### Requirement: Path classification
Every finding SHALL carry exactly one path class from `core`, `non-core`, `test`, `fixture`, `vendored` or `example`. Test, fixture, vendored and example findings SHALL be reported but MUST NOT by themselves drive a verdict worse than the best non-discounted outcome. The class SHALL be marked estimated.

#### Scenario: Core path by name
- **WHEN** a finding is in `src/auth/jwt.ts`
- **THEN** its path class is `core` and its basis for that class is `estimated`

#### Scenario: Test-only classical crypto
- **WHEN** the only classical asymmetric calls are under `tests/`
- **THEN** they appear in the inventory as class `test` and do not count toward exposure

### Requirement: Measured versus estimated basis
Every finding SHALL carry a basis of `measured` or `estimated`. Findings derived from parsed structures (certificate or key algorithm OID and size, literal configuration directives) SHALL be `measured`. Findings derived from pattern matching in source, path classes, and library snapshot lookups SHALL be `estimated`.

#### Scenario: Regex-detected call site
- **WHEN** a finding comes from a source pattern match
- **THEN** its basis is `estimated`

#### Scenario: Parsed key file
- **WHEN** a finding comes from parsing a key or certificate
- **THEN** its basis is `measured`

### Requirement: Weak-digest context gating
MD5 and SHA-1 findings SHALL be reported only when a security context is present nearby and no documented non-security suppression applies. Each suppressed match SHALL be counted and reported in a `suppressed` total.

#### Scenario: MD5 used for password hashing
- **WHEN** `hashlib.md5` appears within a function handling a `password`
- **THEN** a Red finding is recorded

#### Scenario: MD5 used as a cache key
- **WHEN** `md5` appears in code naming an `etag` or `cache_key`
- **THEN** no finding is recorded and the suppressed count increases by one

### Requirement: Hybrid constructions are credited but disclosed
When a file or line names a recognised hybrid construction (such as `X25519MLKEM768`), the scanner SHALL record a PQC hybrid finding and SHALL NOT count the wrapped classical key-exchange component as quantum-vulnerable. Each such exemption SHALL be listed in the report as an estimated credit.

#### Scenario: Hybrid TLS group
- **WHEN** a TLS config lists `X25519MLKEM768`
- **THEN** a hybrid PQC finding is recorded and the classical component is not counted

#### Scenario: Exemption visible
- **WHEN** a classical finding is exempted because of a hybrid construction in the same file
- **THEN** the report lists the exempted finding under hybrid credits

### Requirement: Coverage and truncation disclosure
Every scan result SHALL state files scanned out of candidate files, files skipped with reasons (size cap, binary, budget, read error, symlink), uncovered languages, and surfaces not examined, including runtime TLS negotiation, HSM or CDN terminated crypto, compiled binaries and transitive dependency code. An unread core or non-core file SHALL mark the scan scope-limited.

#### Scenario: Read budget exhausted
- **WHEN** the byte budget ends before all core and non-core candidates are read
- **THEN** the result is marked scope-limited and states how many candidates were unread

#### Scenario: Empty inventory
- **WHEN** the scan finds no cryptographic findings
- **THEN** the output states the inventory is empty for the scanned surfaces and that this is not evidence that no cryptography is used

### Requirement: Deterministic ordering
For identical input trees and options, the scanner SHALL produce findings in a stable order: severity, then path class, then file, then line, then rule id.

#### Scenario: Repeat scan
- **WHEN** the same tree is scanned twice with the same options
- **THEN** the finding lists are identical
