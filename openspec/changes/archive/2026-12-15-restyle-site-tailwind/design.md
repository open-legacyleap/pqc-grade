# Design

## Context

The site is a Next.js 16 static export (`output: "export"`, `trailingSlash`,
`basePath` from `lib/base-path.ts`). It currently imports the full Carbon
stylesheet and IBM Plex CSS but uses only Carbon's `Button` and `Tag`; every
other element is hand-written CSS in a 225-line `globals.css`, with no type
scale, a single 60rem column for both prose and report tables, and status
colors applied as plain text color.

Non-negotiable contracts in the codebase and tests:

- Routes, copy, and sealed sample values render verbatim; no scan surface.
- `data-testid`s (`illustrative-stamp`, `sealed-verdict`, `sealed-sec11`,
  `sealed-sec12`, `sealed-sec13`, `sealed-coverage`, `sealed-agility`,
  `sealed-provenance`, `sample-verdict`) and semantic class hooks
  (`.hero`, `.teaser`, `.sample-row` on `li`) are asserted by tests.
- `lib/status.ts` is the sole owner of status semantics; component sources
  must not hardcode hex colors or reference status CSS variables directly
  (`lib/status.test.ts`).
- Site/CLI boundary check forbids `fs`/`child_process` imports in served
  sources; bundle budget check reads the exported `index.html` chunks.

See proposal.md for motivation. See the `web-site` delta spec for the
observable styling requirement.

## Goals / Non-Goals

**Goals:**
- Replace Carbon/Plex with Tailwind CSS v4 and a small in-repo component
  layer that produces a precise, report-oriented visual language.
- Cut CSS and JS weight substantially; CSS should drop from ~1.2 MB to tens
  of KB.
- Make verdicts, grades, findings, coverage, and provenance legible at a
  glance with accessible status chips and consistent typography.
- Keep all served components server-rendered (no new client JS).

**Non-Goals:**
- No dark theme in this change; light-first design only.
- No copy-to-clipboard button or other interactive island in v1.
- No shadcn/ui scaffolding; it can be added later if interactive primitives
  are needed.
- No changes to content, routes, samples, export pipeline, deployment, or
  the CLI.

## Decisions

### D1 — Tailwind CSS v4 + in-repo component layer; no shadcn/ui yet

Styling uses Tailwind utilities with a shared token layer, plus ~8 small
components under `components/ui/`. shadcn/ui was considered and deferred:
the site has no dialog/tab/combobox needs, and copying its scaffolding now
would add unused surface. The visual conventions (hairline borders, modest
radii, clear focus rings) are borrowed without the dependency.

### D2 — Drop Carbon and IBM Plex; self-host Geist Sans and Geist Mono

Remove `@carbon/react`, `@carbon/styles`, and `@ibm/plex` from
`apps/site/package.json`. Add `tailwindcss` and `@tailwindcss/postcss`
(dev/build-time) and `geist` for self-hosted fonts via `next/font/local`,
exposed as `--font-geist-sans` / `--font-geist-mono` on the root layout.
Geist supports a developer-tool identity distinct from IBM, ships offline
with the export, and avoids network font fetching at build time.

Alternative: keep IBM Plex as a trimmed local subset. Rejected because the
font identity reinforces the IBM association the spec discourages and the
current `@ibm/plex` CSS pulls all weights/languages.

### D3 — Token layer lives in `app/globals.css`

Use `@import "tailwindcss";` and an `@theme` block for:

- neutral ink scale (`--color-ink-*`);
- the existing PQC violet accent ramp (`--color-accent-600: #6425d0`,
  `700: #531ab3`, `800: #451694`);
- status palettes as fg/bg/border triples (`--color-status-success`,
  `--color-status-success-bg`, `--color-status-success-border`, and same
  for warning, error, info), chosen for readable contrast on their chip
  backgrounds;
- container widths (`--container-prose: 42rem`,
  `--container-report: 76rem`) and radius token.

**Important Tailwind v4 detail:** theme variables only referenced by
generated utilities may be tree-shaken from output CSS, while status vars
are consumed dynamically via inline styles. Status variables are therefore
declared in a plain `:root` block (or `@theme static`) so they always ship;
verify their presence in the built CSS.

### D4 — Status semantics stay owned by `lib/status.ts`; chips use `data-status`

Keep `STATUS_CSS_VAR` and the `verdictStatus` / `severityStatus` mappings.
Change the var values from `var(--cds-support-*)` to
`var(--color-status-*)`; update the regex in `lib/status.test.ts` to match
`/^var\(--color-status-/` and keep both source guards ("no component
references status token directly", "no hex colors in components" — update
the searched prefix to `--color-status-`).

Add a `StatusChip` component that renders a labelled chip and sets
`data-status={token}` (no color literals in components). In `globals.css`,
`[data-status="..."]` rules map each token to its fg/bg/border triple.
Verdicts and severities always include their text label; color is
reinforcement, never the only signal.

### D5 — Preserve behavioral test hooks while changing presentation

Keep `.hero`, `.teaser`, `.sample-row` (on each gallery `li`), every
`data-testid`, and existing copy. Tailwind utilities coexist with these
semantic hooks. No existing test should need changes except the status
variable prefix assertion.

### D6 — Report-oriented layout and component vocabulary

- Shared page shell: centered container, max width `76rem` (report pages),
  prose sections constrained to ~`42rem`; responsive padding; header as a
  64px bar with wordmark and nav, footer muted single row.
- Home: asymmetric hero (copy + command block and trust facts) containing
  command, coverage, and privacy guarantee above the fold; sample teaser
  with stamp, verdict card, grade tiles; three SEC cards; outputs row.
- Report detail: breadcrumb, stamp, target heading; verdict band; three
  grade tiles (tabular numerals); inventory and findings tables wrapped in
  horizontal-scroll containers; coverage/not-examined callout; provenance
  as a definition grid with monospace values; mono for file paths, rule
  codes, and scan metadata.
- Gallery: card list with stamp first, verdict chip and metadata.
- Method: prose column, profile/indicator cards, verdict list as chips.

Component inventory: `ui/button`, `ui/status-chip`, `ui/verdict-card`,
`ui/grade-tile`, `ui/callout`, `ui/command-block`; restyled
`site-header`, `site-footer`, `illustrative-stamp`.

### D7 — No new client runtime

All new components are server components. The command block is static
`<pre><code>`. No state, effects, or client directives are added.

### D8 — Build integration and docs

Add `apps/site/postcss.config.mjs` with `@tailwindcss/postcss`. Next 16
static export, `basePath`, and `trailingSlash` are unchanged. Update
`README.md` styling description and `THIRD_PARTY.md` attribution (remove
Carbon/IBM Plex entries if present; add Geist if its licence requires an
entry). Keep the bundle budget check; after measuring the new first-load JS,
tighten the budget deliberately with a reason if significantly below 450 KB.

## Risks / Trade-offs

- **Tailwind v4 + Next 16 PostCSS compatibility** → run a minimal wiring
  spike first (install deps, config, one utility, full build) and confirm
  `build`, `check:bundle`, `check:bundle`-adjacent export checks pass before
  restyling pages.
- **Status vars tree-shaken by Tailwind** → declare them in plain `:root`
  or `@theme static`; verify built CSS contains each `--color-status-*`.
- **Tailwind Preflight alters default rendering** → visually inspect built
  pages/routes for heading, list, table, and button regressions; tests cover
  structure and data values.
- **Status palette contrast** → choose fg/bg pairs with ≥4.5:1 text
  contrast and verify warning is dark amber on pale amber, not yellow on
  white.
- **Attribution/ledger drift** → update `README.md` and `THIRD_PARTY.md` in
  the same change.
- **Font binary/licence** → confirm `geist` package licence and ledger
  requirements; self-hosted files ship in export.

## Migration Plan

1. Add Tailwind/PostCSS/Geist deps, remove Carbon/Plex; spike build.
2. Add token layer, fonts, and base typography.
3. Update status var prefix and test guards.
4. Add UI components and restyle routes/pages in order: shell → home →
   report detail → gallery → method → not-found.
5. Update docs/ledger.
6. Verify tests, typecheck, build, boundary check, export assertions, bundle
   check; optionally tighten budget.

Rollback is a revert of the change commit; no data or deployment migration
is involved.
