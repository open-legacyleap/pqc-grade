# AGENTS.md

npm workspaces monorepo (Node >= 20): `apps/cli` publishes the zero-dependency `pqcgrade` CLI; `apps/site` is the static-export Next.js website. Product docs live in `apps/cli/README.md` and `apps/cli/docs/`.

## Commands

```sh
npm install
npm test                      # CLI compiles src+test to dist-test, then node --test; site runs vitest
npm run build                 # CLI tsc -> dist/; site prebuild manifest -> next build -> postbuild assertions
npm run typecheck
npm run release-check         # brand grep + npm pack tarball parity
npm run check:site-boundary   # served site graph must not reach CLI code or fs/child_process
node apps/cli/scripts/release-gate.mjs   # full publish gate (tests, brands, standards, fixtures, pack)
```

- CLI tests run compiled JS, not TS sources. After editing CLI code/tests: `npm run build:test -w pqcgrade`, then for one file `node --test apps/cli/dist-test/test/<name>.test.js`.
- Site single test: `npm test -w site -- <path>`.
- Site checks require a prior build: `npm run check:bundle -w site` (200 KB gzipped first-load JS budget) and `npm run check:export -w site`.
- No lint/format config exists; `npm run lint` is effectively a no-op. Use `typecheck` + `test`.
- `release-check` uses repo-local `--cache .npm-cache` and `npm pack --ignore-scripts`; if `apps/cli/dist/cli.js` is missing it builds first.

## Architecture and constraints

- CLI flow: `src/cli.ts` -> `lib/walk.ts` -> `lib/extract/*` (rules + key material + TLS/SSH/IaC) -> `lib/evaluate/*` -> `lib/output/*`. Run the built CLI directly with `node apps/cli/dist/cli.js scan <target> --out-dir <dir>` (fixtures live under `apps/cli/test/fixtures/`).
- Rule and standards JSON under `apps/cli/data/` is the source of truth. `scripts/build-rule-data.mjs` is a one-off provenance generator requiring an upstream clone in `/tmp`; do not run it for normal rule edits. Every data row requires a citation, and `apps/cli/scripts/verify-standards.mjs` blocks release on unverified edition pins (currently `cnsa-2-0` is marked `unverified`).
- Scans must stay static/offline: no process spawn or network calls (`test/no-side-effects.test.ts`). The only network path is `pqcgrade snapshot refresh`.
- `apps/cli/src/lib/pkg-root.ts` locates `data/` and `schemas/` by walking up to `package.json` named `pqcgrade`; keep data assets inside `apps/cli`.
- Language enablement at scan time comes from committed `apps/cli/data/language-gates.json`. After changing fixtures/rules, regenerate from `apps/cli` with `node scripts/run-fixture-gate.mjs` (needs built `dist/`); tests assert the recorded decisions match a fresh gate run.
- `apps/cli/docs/grading.md` examples are asserted by `test/grading-doc.test.ts`; update both together.
- Site served code (`apps/site/{app,components,lib}`, excluding tests) may not import `fs`/`child_process` (even type-only) or non-type-only CLI code; filesystem work belongs in `apps/site/scripts/`. Follow `apps/site/AGENTS.md` and read `apps/site/node_modules/next/dist/docs/` before changing Next.js code (v16).
- `apps/site/lib/generated/samples.ts` is generated from `apps/site/samples/*.json` during build — do not hand-edit. Sealing a new sample: `npm run seal -w site [target] [name]` then commit both the envelope and regenerated manifest. Envelopes are validated against `apps/cli/schemas/result.schema.json`.
- Site has no server runtime or live scan surface. Deployment base path is single-sourced in `apps/site/lib/base-path.ts`; `assert-export.mjs` fails on root-absolute URLs escaping it.

## Brand and licensing

- `scripts/release-check.mjs` fails if the upstream reference product name appears anywhere outside `NOTICE`, `THIRD_PARTY.md` (and their `apps/cli/` copies), `openspec/`, or a leading attribution comment block containing "Portions of this file are derived from". Do not write that name into code, comments, docs, or tests.
- Root and `apps/cli/` copies of `LICENSE`, `NOTICE`, `THIRD_PARTY.md` must remain byte-identical. New ported code needs an SPDX `Apache-2.0` header and an entry in `THIRD_PARTY.md`.
- OpenSpec planning artifacts live in `openspec/`; `.opencode/` and `.claude/` contain the opsx commands/skills.
