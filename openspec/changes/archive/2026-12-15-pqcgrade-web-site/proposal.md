# Proposal

## Why

PQC Grade has no public web presence: its outputs are a CLI, self-contained
reports, and a badge, and prospective users evaluating "post-quantum
readiness" have nothing to look at, compare, or share. A static site modeled
on the LeapScore pattern — marketing page, gallery of sealed illustrative
scan reports, and a method page — gives the project the same evidence-first
public face its reports have, and the repo restructure that enables it
(monorepo workspaces) keeps the site and the CLI in one repository with a
hard boundary between them.

## What Changes

- **BREAKING** (repository layout, not CLI behavior): convert the repository
  to an npm workspaces monorepo — private root, `apps/cli` holding the
  current `src/`, `scripts/`, `schemas/`-adjacent CLI material, and `test/`;
  the published `pqcgrade` package is built and published from `apps/cli`
  with unchanged contents, zero runtime dependencies, and unchanged commands,
  flags, exit codes, and outputs.
- Add `apps/site`: a Next.js (App Router) site statically exported
  (`output: "export"`, trailing slashes, single deployment base value) and
  deployed to GitHub Pages through Actions, with `.nojekyll` and an
  export-assertion step. The site has no server runtime: every route is a
  committed document or a build-time rendering of committed inputs.
- Style the site with the Carbon design system (`@carbon/react`,
  `@carbon/styles`, IBM Plex) under a one-time theme override so it does not
  read as an IBM product; color is reserved for status semantics (verdicts,
  Red/Yellow severities), everything else neutral.
- Routes: `/` (marketing hero with the `npx pqcgrade scan .` command as the
  primary CTA and coverage/privacy disclosure above the fold), `/samples`
  (gallery of committed sealed scans), `/samples/[slug]` (pre-rendered
  report view: verdict, SEC-11/12/13 grades, inventory, findings, agility,
  coverage, provenance), `/method` (profiles, standards, grading model), and
  a custom 404 document.
- Sealed sample envelopes: real scans of the bundled fixture corpus (and
  optionally public repositories) committed as `report.json` under the site,
  stamped "illustrative" on every view; the site renders the sealed result
  and never re-derives verdicts, grades, or counts.
- A site-boundary check: the served graph must never reach CLI source code
  or import filesystem/child-process APIs outside build tooling; the check
  fails the build.
- The CLI's own HTML report stays self-contained and offline; it may borrow
  Carbon token values but never the Carbon runtime.

## Capabilities

### New Capabilities

- `web-site`: the project's public website — its routes and content, the
  sealed-sample rendering contract, the illustrative labeling rule, the
  site/CLI boundary enforcement, and the static-export deployment model.

### Modified Capabilities

None. The repository restructure does not change any CLI requirement:
commands, options, exit codes, outputs, zero-runtime-dependency
distribution, and licence files all remain as specified in `cli-interface`.

## Impact

- Repository layout: `src/`, `scripts/`, `test/`, and CLI configs move to
  `apps/cli`; the root becomes a private workspace root. npm publish,
  `prepare`, bin wiring, tsconfigs, and the test runner are rewired to the
  workspace; the published package contents are unchanged.
- New dependencies confined to `apps/site`: Next.js, React, `@carbon/react`,
  `@carbon/styles`, IBM Plex fonts. The CLI keeps zero runtime dependencies.
- New CI: Pages workflow (build on pull requests, deploy from `main`),
  site-boundary check, export assertion.
- New committed data: sealed sample `report.json` envelopes and generated
  sample manifests under `apps/site`.
- The CLI HTML report generator is untouched in behavior; a later change may
  restyle it with Carbon token values.
