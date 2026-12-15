# Design

## Context

See proposal.md — Why. The three grades were ported from an upstream rubric where `SEC-11`, `SEC-12` and `SEC-13` were rows in a five-category, 105-indicator system. In this repository they are the only indicators, so the IDs have no referent in the product. The concepts already have names in the grading prose (`exposure`, `strength`, `agility`) and in internal evaluator variables; only the public labels, the JSON `grades` keys, scoring weight keys and citation strings still carry the rubric IDs. Rule citations point at requirement headings in `openspec/specs/pqc-readiness-verdict/spec.md`, so those headings and the citation strings must move together.

## Goals / Non-Goals

**Goals:**
- Every user-facing and machine-facing surface names the grades by concept: Quantum exposure, Primitive strength, Crypto agility.
- The JSON result contract uses `grades.exposure`, `grades.strength`, `grades.agility` consistently across schema, types, evaluator, sealed samples and site envelope validation.
- Spec headings, rule citation sections, docs and tests agree on the new names.

**Non-Goals:**
- Changing grading semantics, thresholds, verdict derivation, scoring weights values or profile behaviour.
- Renumbering or redefining the upstream rubric; only this repository's wording and contract change.
- Preserving backward compatibility for the old JSON key names (see Decisions).
- Adding a new report section for the grades; markdown/HTML output behaviour stays as is.

## Decisions

### Concept labels and machine names

- Display short labels: `Quantum exposure`, `Primitive strength`, `Crypto agility`. Heading/tables may use the fuller phrases already in the docs ("quantum-vulnerable asymmetric crypto (exposure 0–3)", "weak and legacy primitives (strength findings)", "crypto agility and PQC readiness (agility 0–3)").
- JSON `grades` keys: `exposure` (integer 0–3 or null), `strength` (`{ red, yellow, grade }`), `agility` (integer 0–3 or null). `grades.agility` coexists with the top-level `agility` detail object; the `grades` namespace disambiguates it and mirrors existing internal variable names (`exposure`, `strength`, `agility`) in `evaluate/`.
- Scoring weights keys in `data/standards/scoring.json`: `exposure`, `strength`, `agility` (same values, currently 1 each), and `weightsNote` rewritten without SEC IDs.
- Rule citation `section` strings become `Crypto agility and readiness grade`, matching the renamed requirement heading; the `document` value stays `PQC Grade specification: pqc-readiness-verdict`.

Alternatives considered: keeping `sec11Exposure`-style keys to avoid a breaking schema change (rejected — the user chose full rename and the keys are as meaningless as the labels); naming the JSON key `quantumExposure` (rejected — the spec and codebase consistently say `exposure`). `agility` inside `grades` was accepted over a longer `cryptoAgility` because the object context already names it.

### Clean break, no aliases

`result.schema.json` keeps `additionalProperties: false`; old `sec11Exposure` keys become invalid rather than being accepted as aliases. The project is at v0.1.0 with two sealed samples and no external compatibility commitment; aliases would keep dead rubric wording alive in the public contract. `docs/outputs.md` documents the new keys.

Alternative considered: emitting both old and new keys during a deprecation window. Rejected as permanent clutter for a 0.x contract and it would contradict the requirement that no SEC identifiers remain.

### Citation and spec coherence

Spec requirement headings are renamed with `RENAMED` + `MODIFIED` delta entries; rule data `section` fields change in the same release. The site's generated rule and standard manifests are rebuilt from data during the site prebuild, never hand-edited.

### Re-sealing samples

Both committed envelopes (`bundled-fixtures.json`, `jpadilla-pyjwt.json`) are re-sealed with the renamed schema using `npm run seal -w site`, then the manifest is regenerated. The external sample's frozen clone still exists at the recorded temp path; if it is gone, reclone `jpadilla/pyjwt` at the metadata commit and re-seal. Sample metadata sidecars are unchanged.

## Risks / Trade-offs

- [Old envelopes fail schema validation during transition] -> re-seal both samples before running site build/tests; the manifest build validates every envelope and acts as the check.
- [Citation section strings drift from spec headings] -> update `data/rules/*.json`, `inventory.json` and the spec headings together; rules/standards generation tests cover data shape.
- [Some SEC references missed in tests/comments/docs] -> finish with a repository-wide grep for `SEC-1[123]` outside `openspec/changes/archive/`, `NOTICE` and `THIRD_PARTY.md` (attribution ledger may name upstream material).
- [External sample clone unavailable] -> re-clone the recorded repository/commit before sealing; if unavailable, block and report rather than editing sealed JSON by hand.
- [Stale generated files committed] -> regenerate site manifests via prebuild and check generated files are in sync before commit.
