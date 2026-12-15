# Tasks

## 1. Project scaffold and licensing

- [x] 1.1 Create the package skeleton (TypeScript, Node 20+, zero runtime dependencies, test runner) and verify `npm test` runs an empty suite and `npm pack --dry-run` lists only intended files
- [x] 1.2 Add `LICENSE` (Apache-2.0), `NOTICE` crediting upstream by name, and the `THIRD_PARTY` ledger file; verify the files exist and the ledger starts empty
- [x] 1.3 Add a release-check script that fails on a repo-wide match of the upstream product name outside `NOTICE` and the ledger; verify it fails on a planted match and passes on a clean tree
- [x] 1.4 Confirm upstream copyright holder and the NOTICE wording with the user; verify the decision is recorded in the ledger header

## 2. Finding model and standards data layer

- [x] 2.1 Define the finding, inventory, coverage and result types (including `basis`, `pathClass`, `citation`, `hybridCredits`, `suppressed`); verify with type-check and a schema test for the JSON result
- [x] 2.2 Create `data/standards/` with status tables and strength rules for `nist` and `cnsa2`, each row citing document, section, edition and retrieval date; verify the uncited-row test fails on a planted row
- [ ] 2.3 Verify each status and strength row against the primary sources (FIPS 203/204/205, SP 800-208, FIPS 186-5, NIST IR 8547, CNSA 2.0 advisory), pin editions, and record reviewer sign-off; verify no edition is marked `unverified`
- [x] 2.4 Set the exposure-zero score cap constant with its rationale in the standards data; verify a unit test reads it and documents the value
- [x] 2.5 Add the release gate that fails when any pinned edition is `unverified`; verify against a planted unverified edition

## 3. Walker and safety

- [x] 3.1 Implement the tree walk with ignore rules, file-size and total-byte caps, binary detection and deterministic ordering; verify unit tests for ordering and caps
- [x] 3.2 Refuse symlinks that resolve outside the root and record skip reasons; verify with a fixture containing an escaping link
- [x] 3.3 Port the path classifier with attribution header and ledger entry, plus its tests; verify the ported tests pass
- [x] 3.4 Implement coverage accounting (scanned of total, skipped reasons, scope-limited, uncovered languages, not-examined list); verify with a budget-exhaustion test
- [x] 3.5 Add a test asserting no process spawn and no network call occurs during a scan; verify it passes with networking blocked

## 4. Extractors: source rules and key material

- [x] 4.1 Convert the ported rule tables for JS/TS, Python, Java/Kotlin and Go into declarative rule data with citations; verify the rule loader and the citation check pass
- [x] 4.2 Port the algorithm normalizers and PQC parameter-set and standard-class helpers with attribution; verify the ported tests pass
- [x] 4.3 Implement the source extractor with comment skipping, MD5/SHA-1 security-context gating, suppression counting and wrapper context; verify positive and negative fixtures for each rule and the cache-key false-positive case
- [x] 4.4 Implement hybrid credit handling per design D5, with a recorded credit per exemption; verify a hybrid TLS fixture and an exemption-listing test
- [x] 4.5 Port the DER and PEM reader with attribution; add bounds checks and a fuzz test; verify no key bytes, subjects or serial numbers appear in output
- [x] 4.6 Add the TLS and SSH extractors (group, cipher, host-key and KEX lists, hybrid groups); verify fixtures for nginx, Apache, OpenSSL and `sshd_config`
- [x] 4.7 Add the IaC key-spec extractor for Terraform, CloudFormation and Bicep; verify fixtures including RSA-1024 and a P-256 spec
- [x] 4.8 Add the per-language fixture gate that marks a language uncovered when its fixtures fail; verify with a planted failing fixture
- [x] 4.9 Evaluate C# and Rust against the gate and enable each only if it passes; verify the decision is recorded in the coverage output

## 5. Libraries and agility inputs

- [x] 5.1 Implement manifest and lockfile readers for npm, PyPI, Maven/Gradle and Go modules; verify fixtures including a requirements-only Python project
- [x] 5.2 Build the vendored PQC snapshot re-derived from primary release notes, with a source URL per entry; verify the schema test and that unlisted libraries resolve to `unknown`
- [x] 5.3 Implement library PQC-path resolution (`ready`, `upgrade-required`, `none`, `unknown`); verify version-boundary tests
- [x] 5.4 Implement config-selected-algorithm and CBOM-presence detection, including self-exclusion; verify fixtures for both and a third-party CBOM case
- [x] 5.5 Implement the explicit snapshot refresh command with a pre-request network notice and the stale-snapshot warning; verify the notice prints before any request and a scan never calls it

## 6. Evaluation: grades, verdict, profiles

- [x] 6.1 Implement the SEC-11 exposure grade; verify table-driven tests for every grade including the incomplete-walk case
- [x] 6.2 Implement SEC-12 Red and Yellow classification with profile gating; verify AES-128 differs between `nist` and `cnsa2`
- [x] 6.3 Implement the SEC-13 agility grade; verify predicate tests including the no-call-sites cap
- [x] 6.4 Implement profile evaluation (statuses, Category 5 checks, strength grade); verify ML-KEM-768 versus ML-KEM-1024 under `cnsa2`
- [x] 6.5 Implement verdict precedence, the quantum-safe withholding rules and the confidence ceiling; verify each verdict scenario from the verdict spec
- [x] 6.6 Implement the optional estimated score with cap and fields; verify cap behavior and that unranked verdicts produce no score
- [x] 6.7 Implement the minimum-verdict gate and fail-on-severity gate; verify trip, pass and unranked-warning cases
- [x] 6.8 Document the grading rules and profile semantics in `docs/grading.md`; verify every example in the doc is covered by a test

## 7. Outputs: reports, CBOM, badge

- [x] 7.1 Implement the JSON report writer from the result model; verify the schema test and byte-identical repeat runs with a fixed scan time
- [x] 7.2 Implement the Markdown and HTML renderers in the specified order with evidence, basis, coverage and not-examined sections; verify golden-file tests and that all three formats agree on the verdict and counts
- [x] 7.3 Implement the baseline comparison and the suppressions file with mandatory reasons; verify added, removed and changed detection and the missing-reason error
- [x] 7.4 Implement the CBOM builder for algorithm, key-material, protocol and library components with the `pqcgrade` namespaces; verify against the bundled CycloneDX 1.6 schema offline
- [x] 7.5 Add CBOM determinism, lower-bound-on-truncation and self-exclusion tests; verify they pass
- [x] 7.6 Implement the badge SVG with refusal rules and accessible text; verify the output for each verdict and that `insufficient-data` writes nothing
- [x] 7.7 Document report and CBOM contents in `docs/outputs.md`; verify the sample commands in the doc run as written

## 8. CLI and distribution

- [x] 8.1 Implement `pqcgrade scan` with profile, score, output and gate options, exit codes 0/1/2/3, JSON-to-stdout and quiet modes; verify CLI tests for each exit code and the URL-as-path rejection
- [x] 8.2 Write the README (what it measures, what it does not, profiles, CI snippet, coverage caveats) and `docs/verification.md` describing how standards data is verified; verify the README commands run as written
- [x] 8.3 Run a disagreement comparison against another open-source crypto scanner on a small set of public repositories and record the differences; verify the findings are triaged into fixes or documented limits
- [ ] 8.4 Add the publish workflow with npm provenance and the full release gate (cited data, edition pins, fixtures, brand grep, schema validation, determinism); verify a dry-run publish passes the gate
- [x] 8.5 Run an end-to-end scan on a mixed fixture repository under both profiles and check every output file; verify the verdict, coverage and not-examined statements are present in all formats

## Workflow follow-up

- Check domain and trademark for the name before the first public release.
- Plan v1.1: GitHub Action, SARIF, Ruby, PHP and C/C++ rules.
- Archive the change after review requirements are satisfied.
