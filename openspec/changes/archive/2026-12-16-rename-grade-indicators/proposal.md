# Proposal

## Why

PQC Grade's three grades are publicly labelled SEC-11, SEC-12 and SEC-13, which are orphan indicator IDs inherited from the upstream five-category rubric (where they were rows 11–13 of the Security & Compliance category). PQC Grade has no SEC-01–SEC-10, no categories and no rubric, so the identifiers are opaque, look like citations to an external standard or regulator, and leak an upstream taxonomy a standalone scanner does not have. The product already calls the concepts exposure, strength and agility in its grading prose; the labels and the machine contract should use those names instead.

## What Changes

- **BREAKING** Rename the JSON `grades` keys from `sec11Exposure`, `sec12Strength`, `sec13Agility` to `exposure`, `strength`, `agility` in the result schema, TypeScript types, evaluator and sealed sample envelopes. No compatibility aliases: the schema keeps `additionalProperties: false` and both committed samples are re-sealed.
- Rename the scoring weights keys in `data/standards/scoring.json` from `sec11`/`sec12`/`sec13` to `exposure`/`strength`/`agility` and rewrite the weights note and strength-rules description without SEC IDs.
- Rename the rule citation section strings from `SEC-13 agility and readiness grade` to the renamed requirement heading in the `pqc-readiness-verdict` specification.
- Replace SEC-11/SEC-12/SEC-13 labels across the CLI docs, the public site (home, method, samples, standards, sealed-sample tiles) and the method metadata with Quantum exposure / Primitive strength / Crypto agility, using the full descriptions on headings and tables.
- Update the `pqc-readiness-verdict` and `web-site` specifications to name the indicators by concept rather than by rubric ID.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `pqc-readiness-verdict`: requirement headings, scenario wording and the grade field names change from SEC-11/SEC-12/SEC-13 to exposure/strength/agility; grading semantics and thresholds are unchanged.
- `web-site`: route requirements refer to the exposure, strength and agility grades and strength rules instead of SEC-11/SEC-12/SEC-13; rendered content and sealed-sample field access follow the renamed envelope keys.

## Impact

- CLI: `apps/cli/schemas/result.schema.json`, `src/types.ts`, `src/lib/evaluate/{index,score}.ts`, `data/standards/{scoring,strength-rules}.json`, `data/rules/*.json` and `data/rules/inventory.json` citation sections, `src/lib/output/*` where grades are read.
- Docs: `apps/cli/README.md`, `apps/cli/docs/grading.md`, `apps/cli/docs/outputs.md`.
- Site: `lib/envelope.ts`, `app/page.tsx`, `app/method/page.tsx`, `app/samples/page.tsx`, `app/samples/[slug]/page.tsx`, `app/standards/page.tsx`, route tests, and `samples/*.json` (re-sealed) with regenerated site manifests.
- CLI tests covering evaluate, schema, badge, baseline, JSON/e2e scenarios and grading-doc examples; site tests asserting the old labels.
- Existing JSON consumers of v0.1.0 output see the grade keys renamed; no backward-compatibility shim is provided.
