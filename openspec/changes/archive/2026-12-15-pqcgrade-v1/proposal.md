# Proposal

## Why

Security teams need to know how much of their code must change before post-quantum migration, and today they have no open, offline, evidence-backed way to find out. Existing tools either require a network service or return a single score with no inventory behind it. PQC Grade is a standalone Apache-2.0 CLI that statically scans a codebase, inventories its cryptography, and states a readiness verdict. It says what was measured, what was estimated, and what was not scanned. The NIST and CNSA 2.0 timelines make this useful now.

## What Changes

- New open-source CLI, npm package `pqcgrade` (name unclaimed as of 2026-12-15; domain and trademark not yet checked).
- **Primary user:** a security or platform engineer inventorying their own repositories, usually in CI. The output leads with the inventory and evidence (file, line, rule, basis). The grade is secondary. A badge is offered for open-source maintainers.
- **Three indicators, one shared scan:**
  - SEC-11: quantum-vulnerable asymmetric crypto (RSA, ECDSA, ECDH, DH, DSA, Ed25519, X25519) on core and non-core paths, plus PQC and hybrid use.
  - SEC-12: Red findings for broken or legacy primitives, Yellow findings for CNSA 2.0 strength gaps.
  - SEC-13: crypto agility and PQC readiness (centralization, configurable algorithms, library PQC path, CBOM presence).
- **Verdict:** quantum-safe, in-transition, migration-owed, not-started, plus the unranked no-crypto-in-source and insufficient-data. SEC-11 and SEC-13 drive the NIST verdict. SEC-12 joins the verdict only under CNSA 2.0.
- **Score:** optional, behind a flag, labelled estimated.
- **Two profiles:** NIST (IR 8547, FIPS 203/204/205, SP 800-208) and CNSA 2.0 (adds Category 5 parameter checks).
- **v1 surfaces:**
  - source call sites
  - committed certificates and keys, parsed (measured)
  - TLS and SSH configs
  - IaC KMS key specs (Terraform, CloudFormation, Bicep) at regex level
- **v1 languages:** JS/TS, Python, Java/Kotlin and Go in depth. C# and Rust are a stretch goal, gated on passing fixture tests. Ruby, PHP and C/C++ are deferred and disclosed as uncovered.
- **Outputs:** per-algorithm inventory with status under each profile, CycloneDX 1.6 CBOM, Markdown, HTML and JSON reports, and a PQC Grade badge.
- **Distribution:** CLI only, with documented exit codes and a CI snippet. A GitHub Action is deferred to v1.1.
- **Measured versus estimated:** every finding and verdict carries its basis. Parsed facts are measured. Regex call sites, path classes, the agility composite and library readiness from the snapshot are estimated. Every output states files scanned out of total, uncovered languages and not-examined surfaces. `quantum-safe` is refused when coverage has gaps. "No crypto" is worded as "none found in scanned source".
- **Constraints:** static analysis only (target code is never executed, symlinks never leave the root), no network by default (the library snapshot is vendored and refreshed only by an explicit command), zero runtime dependencies, deterministic output.
- **Approach (recommended): focused rebuild with attributed ports.**
  - Port the pure, dependency-free pieces: the DER reader, path classifier, algorithm normalizers and the rule tables. Rule tables move into declarative data files.
  - Port the upstream tests as the behavioral spec.
  - Reimplement the walker, verdict and score, CBOM, reports and badge.
  - Rejected: fork-and-strip (brand and rubric coupling in data formats and history) and clean-room (loses the accumulated rule fixes).
- **Licensing:** Apache-2.0 with a `NOTICE`, a `THIRD_PARTY` ledger of ported files, and per-file SPDX and "portions derived" headers. Upstream is credited factually by name, with no logo, marketing or CTA. CBOM namespaces, UUID namespace and tool name use `pqcgrade`.
- **Standards verification:** a cited `data/standards/*.yaml` is the single source of truth for status and strength tables. A test fails any rule or status row without a citation. Editions are pinned, tables are reviewed by two people, and a golden corpus is compared against another crypto scanner on public repositories.

## Capabilities

### New Capabilities
- `crypto-inventory-scan`: static walk of a tree that produces algorithm findings across the v1 surfaces, with path classes, measured/estimated basis and coverage disclosure.
- `pqc-readiness-verdict`: SEC-11/12/13 grades, the verdict ranks, the optional estimated score, and the NIST and CNSA 2.0 profile evaluation.
- `crypto-standards-data`: cited, versioned status and strength tables, and the vendored library PQC snapshot with its explicit refresh command.
- `cbom-export`: deterministic CycloneDX 1.6 output that validates offline.
- `readiness-reports`: JSON, Markdown and HTML reports and the badge, each carrying coverage and basis.
- `cli-interface`: commands, flags, exit codes and CI gate behavior.

### Modified Capabilities
<!-- None: openspec/specs is empty. -->

## Impact

- New repository content only: the CLI source, the data files, the fixture corpus, and `LICENSE`, `NOTICE` and `THIRD_PARTY`.
- No existing code or specs are affected.
- External: npm publish with provenance. Node 20 or later.
- Reference material is read-only: the upstream repo (Apache-2.0) cloned to a scratchpad.

## Open Questions

- Who holds copyright on the upstream code, and is a NOTICE sufficient for them? The one commit visible in a shallow clone has the same git author as this repo.
- Is NIST IR 8547 final, and which edition is pinned? Upstream cites "2026-10" and this has not been verified.
- Is the upstream CNSA 2.0 table (P-256, SLH-DSA, SHA-256 in KDFs) correct? The P-256 rule text looks imprecise.
- Does the verdict treat the file-level hybrid exemption, which can hide classical findings, as measured or estimated?
- Which four languages come first for the target estate?
- Is disclosing transitive dependency code as not scanned enough for v1?

## First release is shippable when

- Every output states coverage and not-examined surfaces.
- No target code is executed, the network is off by default, and symlink escape is blocked.
- The DER parser is fuzzed, and output never contains key bytes or literal IVs.
- JSON and CBOM output is byte-identical for identical input.
- The CBOM validates offline against the CycloneDX 1.6 schema.
- The standards data is fully cited and reviewed.
- Each language has a fixture corpus with false-positive and false-negative cases.
- A repo-wide search finds no `leapscore` outside the THIRD_PARTY ledger and NOTICE.
- The package is published to npm with provenance.
