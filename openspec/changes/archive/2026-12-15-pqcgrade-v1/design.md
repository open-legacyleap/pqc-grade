# Design

## Context

The repository is greenfield: it holds only OpenSpec scaffolding and no source. The reference implementation (an Apache-2.0 scanner, read in a scratchpad clone) puts roughly 2k lines of logic behind a rule pack, a walker, a verdict derivation and a CBOM builder. That logic is coupled to a larger scanner: its scan context, read-budget pooling, orchestrator, a shared contracts package, a 2,056-line rubric file and a band vocabulary used to cap the score. Brand strings also sit in data formats (tool name, property namespace, UUID namespace). See proposal.md for motivation and scope.

Observed in the reference, and relevant to design:
- Detection is line-by-line regex with no AST. Quality comes from context heuristics, suppressions and tests.
- Only the DER reader, path classifier and algorithm normalizers are pure and dependency-free.
- Under the NIST profile the verdict uses SEC-11 and SEC-13 only. SEC-12 joins under CNSA 2.0.
- Hybrid constructions exempt the classical component file-wide, which can hide findings.

## Goals / Non-Goals

**Goals:**
- A small, readable, zero-runtime-dependency Node 20+ CLI whose every claim traces to a cited data row.
- Port proven pure logic and tests with attribution. Replace everything brand- or monorepo-coupled.
- Make "measured versus estimated" and "not scanned" first-class fields in the data model, not prose added at render time.

**Non-Goals:**
- No AST or dataflow analysis, no binary or runtime analysis, no transitive dependency source scanning.
- No repository cloning, hosted service, GitHub Action or SARIF in v1.
- No attempt to match the reference's scores or fingerprints.

## Decisions

**D1. Focused rebuild with attributed ports.**
Port verbatim, with headers and ledger entries: DER reader, path classifier, algorithm normalizers, rule tables and their tests. Rewrite the walker, verdict, score, CBOM and reporting.
Alternatives: fork-and-strip (drags the orchestrator, contracts package, rubric and brand strings along, and a 2k-line rubric file would have to be understood anyway); clean-room (loses the edge cases encoded in rules and tests, costs the most time).

**D2. Pipeline of pure stages over a typed finding model.**
```
walk -> extractors -> findings -> inventory
     -> profile evaluator (nist|cnsa2) -> verdict (+score)
     -> renderers: json | md | html | cbom | badge
```
Every stage takes plain data and returns plain data. Extractors are one per surface (source, tls-ssh, key-material, iac, libraries). A finding is `{rule, algorithm, use, paramSet, file, line, pathClass, basis, severity, citation}`. `basis` is `measured | estimated` and is set by the extractor, never inferred later.

**D3. Rules as declarative data with citations.**
Rule files are TypeScript-free data (JSON or YAML compiled at build). Patterns that need a callback in the reference (algorithm derived from a capture group) become a `map` from capture to canonical name inside the data. Standards status and strength tables live in `data/standards/`, each row citing document, section, edition and retrieval date. A test fails any uncited row. A rule fixture check requires one positive and one negative fixture per rule.
Alternative: keep rules as code, as in the reference. Rejected because review against sources would require reading engine code.

**D4. Own the score definition.**
The reference caps the score using a band floor from its own rubric. PQC Grade defines its own constant in standards data (`score_cap_when_exposure_zero`), set at design time and documented, and ships the score behind a flag and labelled estimated. Weights are equal, as in the reference, and this is stated as a convention, not a standard.
Alternative: omit the score. Kept optional because it was requested; the verdict stays the headline.

**D5. Hybrid exemption is an estimated credit.**
Resolves a proposal open question. The exemption is kept (otherwise hybrid deployments look worse than classical-only) but each exemption is emitted as a record and listed in reports, and any verdict that relies on one is estimated. The `quantum-safe` verdict additionally requires that no exemption was needed in a non-TLS/SSH source file.
Alternative: drop the exemption. Rejected as it produces false alarms for genuine hybrid code.

**D6. Quantum-safe is a high bar.**
`quantum-safe` requires exposure 3, all PQC standard under the profile, no strength gap, and no coverage gap. Anything less is `in-transition` with a stated reason. Confidence never exceeds `medium`.

**D7. Languages: four deep, stretch two.**
Resolves a proposal open question. JS/TS, Python, Java/Kotlin and Go ship in v1. C# and Rust are enabled only if their fixture set passes before release; otherwise they are reported uncovered. Ruby, PHP and C/C++ wait. Uncovered languages are always disclosed.

**D8. Library resolution: four ecosystems, vendored snapshot.**
npm, PyPI, Maven/Gradle and Go modules manifests and lockfiles are parsed with small hand-written readers. The PQC snapshot is vendored, re-derived from primary release notes (not copied), versioned, and refreshed only by an explicit network command. Unknown never becomes ready.

**D9. Safety by construction.**
The walker uses `lstat`, resolves real paths, refuses symlinks leaving the root, caps file size and total bytes, and never spawns processes. Key and certificate material is reduced to algorithm and size at parse time, and the raw bytes are never stored in any structure that reaches output. The DER reader is bounded and fuzz-tested.

**D10. Determinism.**
Findings sort by severity, path class, file, line, rule. The CBOM serial is a UUIDv5 under a `pqcgrade` namespace of a content hash. Scan time is injectable for tests.

**D11. Output model carries the honesty fields.**
`coverage` (scanned, total, skipped with reasons, uncovered languages, not-examined, scope-limited), `basis`, `confidence`, `suppressed` counts and `hybridCredits` are part of the JSON result. Renderers only format them. This prevents a renderer from omitting them.

**D12. Attribution mechanics.**
`NOTICE` credits upstream by name, a ledger file lists each ported file with SPDX id and a modification statement, and a release check greps for the upstream product name outside those two files. Package namespaces use `pqcgrade`.

**D13. CLI only, local paths only.**
No cloning, so no network in scan, no credentials handling. Exit codes 0/1/2/3. A CI snippet is documented instead of an Action.

## Risks / Trade-offs

- [Regex heuristics produce false positives and negatives] → Mark all call-site findings estimated, require positive and negative fixtures, disclose confidence, and never claim `quantum-safe` under coverage gaps.
- [Rule or status table is wrong against NIST or CNSA 2.0 sources] → Cited data, pinned editions, a release gate on unverified editions, two-person review, and a disagreement run against another scanner on public repositories. Known suspects from the reference: the P-256 rule wording, the SLH-DSA row under CNSA 2.0 and the SHA-256 KDF rule.
- [Library snapshot goes stale] → Date and version in every report, staleness warning after 180 days, explicit refresh command, `unknown` as the default.
- [Core-path classification is a naming guess] → Marked estimated, discounted classes never drive the verdict, and the class is shown on every finding.
- [Optimistic hybrid exemption hides classical use] → D5: listed, estimated and excluded from `quantum-safe`.
- [Attribution done wrong] → Ledger plus grep check in the release gate, and confirmation of upstream copyright holder before first publish.
- [C/C++ OpenSSL is the largest gap for security teams] → Loud uncovered-language disclosure in v1, a candidate for v1.1.
- [Scope is large for a first release] → The stretch languages and optional score can be cut without changing the specs.

## Migration Plan

Greenfield, so there is no migration. Release plan: tag, build, run the release gate (cited data, edition pins, fixtures, brand grep, schema validation, determinism), then publish to npm with provenance. Rollback is `npm deprecate` and a patch release.

## Open Questions

- Who holds copyright on the reference code, and is a NOTICE sufficient for them? Must be settled before first publish; it does not change specs or tasks beyond the NOTICE wording.
- Which edition of NIST IR 8547 is current, and does the reference's status table match it? This is a data-verification task, tracked in tasks.md, and does not change the spec.
- Exact value of the score cap. A data constant to be set in the standards file with its rationale.
