# Tasks

## 1. Monorepo restructure

- [x] 1.1 Move CLI material (`src/`, `scripts/`, `test/`, `data/`, CLI tsconfigs, `.gitignore` entries) into `apps/cli/` with `apps/cli/package.json` keeping name `pqcgrade`, `bin`, `files`, `engines`, `prepare`, and devDependencies; verify `npm test` and `npm run build` pass from `apps/cli`
- [x] 1.2 Convert the root `package.json` to a private workspace root (`"workspaces": ["apps/*"]`) with delegating `build`, `test`, `typecheck`, and `release-check` scripts; verify root `npm test`, `npm run build`, and `npm run release-check` all pass
- [x] 1.3 Add a tarball-parity check to the release-check that packs `apps/cli` and asserts the file list, bin path, NOTICE/LICENSE presence, and zero runtime dependencies match the pre-move package; verify it passes and fails when the package contents are perturbed
- [x] 1.4 Update README and CONTRIBUTING-style docs for the new commands and layout; verify the documented commands run as written from a clean checkout

## 2. Site scaffold (Next.js + Carbon)

- [x] 2.1 Scaffold `apps/site` as a Next.js App Router workspace with pinned versions, `output: "export"`, `trailingSlash`, and `lib/base-path.ts` as the single `SITE_BASE` value; verify `npm run build --workspace` produces a static `out/` directory
- [x] 2.2 Add `@carbon/react`, `@carbon/styles`, and self-hosted IBM Plex fonts with a per-component import setup; verify the dev server renders a Carbon component and the production bundle size stays within the agreed budget
- [x] 2.3 Apply the Carbon theme override (accent/interactive tokens, PQC Grade identity) so the site does not read as IBM-branded; verify with a visual review checkpoint screenshot before merge
- [x] 2.4 Add `lib/status.ts` owning the verdict/severity-to-Carbon-support-token mapping; verify a test asserts every verdict and severity maps to exactly one status token and no component hardcodes status colors
- [x] 2.5 Implement the root marketing route (install command CTA, coverage and privacy disclosure above the fold, illustrative-labelled sample teaser); verify the rendered page contains all three disclosures without scrolling
- [x] 2.6 Implement the `/method` route (profiles, standards citations, SEC-11/12/13 indicators, measured-vs-estimated distinction); verify the rendered page states both profiles and all three indicators
- [x] 2.7 Implement the custom 404 document linking to the root route; verify an unknown path serves it

## 3. Sealed samples pipeline

- [x] 3.1 Add a sealing script that runs the shipped scanner over the bundled fixture corpus and writes a committed `report.json` envelope under `apps/site/samples/`; verify the envelope validates against `schemas/result.schema.json`
- [x] 3.2 Add the prebuild manifest generator (`lib/generated/samples.ts`, never hand-edited) and `lib/samples.ts` validation/slug/sort logic; verify tests cover ordering by sealed scan time descending, slug derivation, and rejection of invalid or unsupported-version envelopes
- [x] 3.3 Implement the `/samples` gallery route rendering every committed envelope with the illustrative label before any score; verify a test asserts the label precedes the score on every row
- [x] 3.4 Implement `/samples/[slug]` with `generateStaticParams` and `dynamicParams = false`, rendering the sealed verdict, grades, inventory, findings, agility, coverage, and provenance verbatim; verify a test pins that displayed values equal the sealed envelope values and unknown slugs serve the 404 document
- [x] 3.5 Add the shared illustrative-stamp component and a test asserting it appears on gallery rows, detail pages, and the home teaser; verify the test fails when the stamp is removed from any view

## 4. Boundary enforcement and CI

- [x] 4.1 Add `tooling/checks/site-boundary.ts` analyzing the served import graph and failing on CLI runtime imports or `fs`/`child_process` outside build tooling; wire it as root `check:site-boundary`; verify it passes on the clean site and fails on an injected violation fixture
- [x] 4.2 Add the export-assertion postbuild script (fails on error documents or root-absolute URLs escaping the base path) and `.nojekyll` writing; verify `npm run check:export` passes on a fresh build
- [x] 4.3 Add the Pages workflow (build on pull requests, deploy only from `main` via the artifact flow) and document the one-time Pages source setting; verify the workflow runs green on a pull request and deploys only on `main`

## 5. Integration verification

- [x] 5.1 Run the full gate set from a clean checkout (root `npm test`, `check:site-boundary`, site build + export assertion, release-check tarball parity); verify all pass and record the results in the change's apply notes

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
- Verify the archived result.
