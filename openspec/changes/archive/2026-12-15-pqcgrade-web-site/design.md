# Design

## Context

See proposal.md — Why. Current state that shapes the approach:

- The repository is a single publishable package: root `package.json` is the
  `pqcgrade` bin, with `files` whitelisting `dist`, `data`, and the licence
  files, a `prepare` build, and a custom test runner (`scripts/run-tests.mjs`).
- The scan result contract lives in `schemas/result.schema.json` and
  `src/types.ts`; the CLI writes `report.json` validated against the schema.
- The CLI HTML report (`src/lib/output/html.ts`) is a self-contained file
  with one inline style block; it must stay that way.
- The pattern to mirror is verified from the LeapScore repository: private
  npm-workspaces root, `apps/site` as a Next.js App Router app with
  `output: "export"`, committed sealed sample envelopes with generated
  manifests, a boundary check that fails the build, and GitHub Pages
  deployment through Actions.

## Goals / Non-Goals

**Goals:**

- Convert to the LeapScore monorepo pattern without changing the published
  `pqcgrade` package's contents, commands, or zero-runtime-dependency
  property.
- A statically exported Carbon-styled site with no server runtime, deployed
  to GitHub Pages through CI.
- Sealed sample envelopes committed and rendered verbatim; illustrative
  labeling enforced by tests.
- An enforced site/CLI boundary checked at build time.

**Non-Goals:**

- Restyling the CLI's self-contained HTML report with Carbon tokens (later
  change; this change leaves `src/lib/output/html.ts` behavior untouched).
- Any live scan surface, report upload, or user-data handling on the site.
- A GitHub Action app (LeapScore has one; pqcgrade's CI gating already works
  via exit codes).
- Custom domain setup (the site ships behind the project Pages URL; `SITE_BASE`
  makes a later flip a one-value change).

## Decisions

### D1: Monorepo shape — private root, `apps/cli` keeps the published package

Root `package.json` becomes `private: true` with `"workspaces": ["apps/*"]`
and delegating scripts (`build`, `test`, `lint`, `check:*`). `src/`,
`scripts/`, `test/`, `data/`, and the CLI tsconfigs move to `apps/cli/`;
`apps/cli/package.json` keeps `name: "pqcgrade"`, `bin`, `files`, `engines`,
`prepare`, and all devDependencies. Publishing runs from the workspace
(`npm publish -w pqcgrade` or `cd apps/cli`), preserving npm provenance.

*Alternative considered:* keeping the root as the CLI package and adding
`site/` as the only workspace. Rejected: the user chose the full LeapScore
pattern, and the symmetric `apps/*` layout is what the boundary-check and
delegation scripts expect.

*Guard:* a release-check step packs `apps/cli` and asserts the tarball's file
list and key contents (bin path, `files` coverage, NOTICE, zero runtime
dependencies) match the pre-move package.

### D2: Contract stays in `apps/cli`; the site consumes it build-time only

The result schema (`schemas/result.schema.json`) and result types stay owned
by the CLI package — producer-owned, like LeapScore's `@leapscore/contracts`.
The site imports them **type-only / at build time** (schema validation of
committed envelopes happens in the prebuild script, not in served code). If
shared runtime constants (wording, thresholds) are ever needed, a
`packages/contracts` extraction is the follow-up; v1 does not add it.

*Alternative considered:* extracting `packages/contracts` now. Rejected for
v1: pqcgrade's site needs types and schema, not shared runtime constants;
one fewer package keeps the restructure small.

### D3: Next.js static export with a single deployment value

`apps/site` is Next.js (App Router, version pinned) with
`output: "export"`, `trailingSlash: true`, and `basePath`/`assetPrefix`
derived from one `lib/base-path.ts` value (`SITE_BASE`). `postbuild` writes
`.nojekyll` and runs an export-assertion script that fails on error
documents or root-absolute URLs escaping the base path.

*Alternative considered:* Astro with React islands. Rejected: the user chose
the LeapScore pattern, which is Next.js; Carbon renders fine as build-time
prerendered client components.

### D4: Carbon via `@carbon/react` with a token-override theme

`@carbon/react` + `@carbon/styles`; only the components used are imported
(per-component imports keep the bundle lean). IBM Plex is self-hosted
(`@carbon/fonts` or bundled woff2) — no font CDN. A theme-override layer
sets accent/interactive tokens to PQC Grade branding so the site does not
read as IBM. A single `lib/status.ts` module owns the mapping from verdict
and severity to Carbon support tokens (`support-error`, `support-warning`,
`support-success`, neutral), so no page restates status colors — the site
analogue of LeapScore's "color is reserved for band tiers" rule.

*Alternative considered:* Tailwind + Carbon tokens only. Rejected: the user
chose Carbon; full components (DataTable, Tag, Notification) are the point.

### D5: Sealed sample pipeline

Sealed envelopes are committed at `apps/site/samples/*.json` — real runs of
the shipped scanner (v1: the bundled `test/fixtures/scan-target` corpus;
optionally public-repository scans, each labelled illustrative). A prebuild
script generates `lib/generated/samples.ts` (manifest; never hand-edited);
`lib/samples.ts` validates each envelope against the result schema, derives
the slug from the file name, and sorts by sealed scan time descending.
`/samples/[slug]` uses `generateStaticParams` with `dynamicParams = false`.
The site renders sealed values verbatim; a test pins that no rendering path
recomputes verdict, grades, or counts.

### D6: Boundary check as a build-time script

`tooling/checks/site-boundary.ts` (root workspace script `check:site-boundary`)
analyzes the site's served import graph and fails when it reaches `apps/cli`
runtime code or imports `fs`/`node:fs`/`fs/promises`/`child_process` outside
build tooling (prebuild scripts and the manifest generator are build tooling
and exempt). Type-only imports of CLI types are allowed — they are erased
before serving. The check runs in CI on every pull request.

### D7: Illustrative labeling is a shared component, asserted by tests

One shared component renders the illustrative stamp (target, commit or
fixture, scan time, "illustrative — not a verdict on the project"). Every
sample view composes it; a test asserts the stamp appears on the gallery
rows, detail pages, and the home teaser before any score is shown.

## Risks / Trade-offs

- [Restructure breaks the published package] → release-check packs `apps/cli`
  and diffs file list, bin path, and dependency count against the pre-move
  package; a dry-run publish in CI before any real release.
- [Carbon bundle weight on mostly-static pages] → per-component imports,
  no global `@carbon/react` barrel import; measure bundle size in CI and
  keep a budget; fall back to hand-rolled markup for any page where Carbon
  components add weight without interaction.
- [Carbon reads as IBM-branded] → dedicated theme-override task with a
  visual review checkpoint before merge.
- [TypeScript 7 / Next version churn in the CLI workspace] → pin exact
  versions in both workspaces; the site workspace pins its own toolchain.
- [Publishing third-party repository scans raises attribution questions] →
  v1 samples come from the bundled fixture corpus; any public-repo sample
  carries the illustrative label, the target repo link, and the commit, and
  is opt-in per sample.
- [npm workspaces changes local dev flow (hoisted node_modules, `prepare`
  on install)] → document the new commands in README; keep `npm test` at the
  root working via delegation.

## Migration Plan

1. **Restructure commit:** move CLI files to `apps/cli`, add private root +
   workspaces, rewire scripts/tsconfigs/test runner; verify tests pass and
   the packed tarball matches the pre-move package. This commit alone must
   leave `npm install -g` behavior unchanged.
2. **Site scaffold:** `apps/site` with Next static export, Carbon theme
   override, routes, 404 document; export assertion and boundary check
   green.
3. **Samples:** fixture-corpus scan sealed and committed; gallery + detail
   routes; labeling tests.
4. **CI:** Pages workflow (build on PRs, deploy from `main` via artifact
   flow); one-time repository setting: Pages source = GitHub Actions.

Rollback: the restructure is isolated in step 1 and revertible on its own;
the site is additive and can be removed without touching the CLI. No
published-package version is cut until step 1's tarball check passes.

## Open Questions

- Final `SITE_BASE` value (project Pages URL vs custom domain) — a
  one-value flip whenever hosting is decided; does not change any task.
- Whether v1 ships one fixture-corpus sample or several (including
  public-repo scans) — the pipeline supports any number; the task list
  covers "at least one committed sample".
