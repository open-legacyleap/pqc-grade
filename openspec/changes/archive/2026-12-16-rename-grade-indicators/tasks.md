# Tasks

## 1. Core contract and evaluator

- [x] 1.1 Rename the result schema grade keys in `apps/cli/schemas/result.schema.json` and `apps/cli/src/types.ts` from `sec11Exposure`/`sec12Strength`/`sec13Agility` to `exposure`/`strength`/`agility`; verify `npm run typecheck` catches every stale reference and the schema compiles.
- [x] 1.2 Update `apps/cli/src/lib/evaluate/index.ts` and `score.ts` to emit the renamed keys and read scoring weights as `exposure`/`strength`/`agility`; rename the weight keys and rewrite `weightsNote` in `apps/cli/data/standards/scoring.json` without SEC IDs; verify `npm run build:test -w pqcgrade` and `node --test apps/cli/dist-test/test/evaluate.test.js`.
- [x] 1.3 Update CLI tests that construct or assert grade objects (`test/evaluate.test.ts`, `test/result-schema.test.ts`, `test/badge.test.ts`, `test/baseline.test.ts`, `test/json-report.test.ts`, `test/e2e.test.ts`, `test/extract-engine.test.ts`, `test/normalize.test.ts`, `test/grading-doc.test.ts`) to use the new keys and wording; verify `node --test apps/cli/dist-test/test/result-schema.test.js apps/cli/dist-test/test/evaluate.test.js apps/cli/dist-test/test/json-report.test.js`.

## 2. Rule data and citations

- [x] 2.1 Replace `SEC-13 agility and readiness grade` citation sections in `apps/cli/data/rules/{python,js-ts,go,java-kotlin,csharp,rust,inventory}.json` with `Crypto agility and readiness grade`, and remove SEC wording from `inventory.json` description and `data/standards/strength-rules.json` description; verify `grep -rn "SEC-1[123]" apps/cli/data` returns nothing.
- [x] 2.2 Verify the rule data still loads and citations resolve identically in tests: `node apps/cli/scripts/verify-standards.mjs` and `node --test apps/cli/dist-test/test/rules-data.test.js apps/cli/dist-test/test/standards-data.test.js`.

## 3. CLI docs

- [x] 3.1 Rewrite the indicator headings and prose in `apps/cli/docs/grading.md` to name the grades Exposure / Strength / Crypto agility (no SEC IDs), update `apps/cli/docs/outputs.md` grade key names and `apps/cli/README.md` indicator bullets/profiles wording; verify `node --test apps/cli/dist-test/test/grading-doc.test.js` passes.
- [x] 3.2 Confirm no SEC identifiers remain in CLI docs: `grep -rn "SEC-1[123]" apps/cli/README.md apps/cli/docs` returns nothing.

## 4. Site wording and envelope

- [x] 4.1 Rename the grade keys in `apps/site/lib/envelope.ts` and its validation, and update `apps/site/app/page.tsx`, `app/samples/page.tsx`, `app/samples/[slug]/page.tsx`, `app/method/page.tsx` and `app/standards/page.tsx` to the concept labels Quantum exposure / Primitive strength / Crypto agility (tiles, headings, metadata, weights note), removing SEC-11/SEC-12/SEC-13 labels; verify `npm run typecheck -w site`.
- [x] 4.2 Update site route tests (`apps/site/app/**/*.test.tsx`, `apps/site/lib/samples.test.ts`) to assert the new labels and grade keys and the absence of SEC IDs; verify `npm test -w site`.

## 5. Sealed samples and generated manifests

- [x] 5.1 Build the CLI and re-seal both samples with the renamed schema: `npm run build -w pqcgrade`, then `npm run seal -w site` for the bundled fixtures and `node apps/site/scripts/seal-sample.mjs /private/var/folders/2_/djxr4wzj2kdd8kgy3st9cw5c0000gn/T/opencode/pyjwt-clone jpadilla-pyjwt` (if the clone is missing, re-clone the repository at the commit in the sample sidecar); verify both envelopes validate against the new schema.
- [x] 5.2 Run the site prebuild to regenerate `apps/site/lib/generated/{samples,rules,standards}.ts`; verify the generated files contain `exposure`/`strength`/`agility` grade keys and no SEC-1 IDs, and commit them with the re-sealed envelopes.

## 6. Integration verification

- [x] 6.1 Run `npm test`, `npm run build`, `npm run typecheck` and `npm run check:site-boundary`; verify all pass.
- [x] 6.2 Run `node apps/cli/scripts/release-gate.mjs`; verify it passes (or reports only the pre-existing unverified CNSA 2.0 pin).
- [x] 6.3 Verify no stray rubric IDs remain outside archived changes: `grep -rn "SEC-1[123]" --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=archive .` returns nothing in served code, docs, data, tests or active specs.

## Workflow follow-up

- Archive the change with `openspec archive rename-grade-indicators` once implementation and review are complete.
