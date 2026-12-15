# Tasks

## 1. Tooling spike and dependencies

- [x] 1.1 Remove `@carbon/react`, `@carbon/styles`, and `@ibm/plex` from `apps/site/package.json`; add `tailwindcss`, `@tailwindcss/postcss` (dev) and `geist`; update the lockfile with `npm install`; verify install exits cleanly and the removed packages are absent from `apps/site/package.json`.
- [x] 1.2 Add `apps/site/postcss.config.mjs` with the `@tailwindcss/postcss` plugin and switch `app/globals.css` to `@import "tailwindcss";` with a throwaway utility in a page; verify `npm run build -w site`, `npm run check:bundle -w site`, and `npm run check:export -w site` succeed before proceeding.
- [x] 1.3 Wire Geist Sans/Mono via `next/font/local` in `app/layout.tsx`, exposing `--font-geist-sans` and `--font-geist-mono`; verify the built HTML references only self-hosted font assets and no Carbon/Plex assets remain in `out/`.

## 2. Token layer and base typography

- [x] 2.1 Define `@theme` tokens in `app/globals.css`: ink scale, PQC violet accent ramp (`#6425d0`/`#531ab3`/`#451694`), prose (`42rem`) and report (`76rem`) containers, radius, and font families mapped to the Geist variables. Verify the built CSS emits the used utilities/tokens.
- [x] 2.2 Declare the status fg/bg/border triples (`--color-status-{success,warning,error,info}` plus `-bg`/`-border`) in a plain `:root` block (or `@theme static`) with ≥4.5:1 text contrast on their chip backgrounds. Verify every status variable is present in the built CSS even if unused by generated utilities by grepping built CSS for each `--color-status-` name.
- [x] 2.3 Set base typography and Prose/report measures: body font, heading scale, tabular numerals for grades/data, monospace for commands and paths; verify the unstyled-page ad hoc utility from 1.2 is removed and `npm test -w site` passes.

## 3. Status semantics

- [x] 3.1 Update `STATUS_CSS_VAR` in `apps/site/lib/status.ts` from `var(--cds-support-*)` to `var(--color-status-*)`; update `apps/site/lib/status.test.ts` regex to `/^var\(--color-status-/`; verify `npm test -w site -- lib/status.test.ts` passes.
- [x] 3.2 Update the component source guard in `lib/status.test.ts` to forbid direct `--color-status-` references in `app/` and `components/` (while keeping the no-hex rule); verify the guard test fails when a temporary reference is added and passes once removed.

## 4. UI components and site shell

- [x] 4.1 Add `components/ui/button.tsx` (primary/secondary/ghost variants, link or button element), `components/ui/status-chip.tsx` (label + `data-status`, palette rules in `globals.css`), and `components/ui/callout.tsx`; verify all are server components with no hex colors and `npm run typecheck -w site` passes.
- [x] 4.2 Add `components/ui/verdict-card.tsx`, `components/ui/grade-tile.tsx`, and `components/ui/command-block.tsx` (static `<pre><code>`, no client JS); verify all are server components and `npm run typecheck -w site` passes.
- [x] 4.3 Restyle `components/site-header.tsx`, `components/site-footer.tsx`, and `components/illustrative-stamp.tsx` keeping the illustrative stamp `data-testid` and copy intact; verify header/footer/stamp tests pass and the page renders responsively at narrow width (manual build check).

## 5. Route restyling

- [x] 5.1 Restyle the home route (`app/page.tsx`) with the asymmetric hero (command, coverage, privacy above the fold), sample teaser with stamp + verdict card + grade tiles, SEC cards, and outputs row, preserving `.hero` and `.teaser` hooks and all copy; verify `app/page.test.tsx` and `lib/illustrative.test.tsx` pass.
- [x] 5.2 Restyle the sample detail route (`app/samples/[slug]/page.tsx`) with breadcrumb, stamp, verdict band, grade tiles, scroll-wrapped inventory/findings tables, coverage/not-examined callout, agility and provenance grids, preserving all `data-testid`s and verbatim sealed values; verify `app/samples/[slug]/page.test.tsx` passes.
- [x] 5.3 Restyle the sample gallery (`app/samples/page.tsx`) with cards keeping `li.sample-row`, `sample-verdict` test id, and stamp-before-verdict order, and restyle the method (`app/method/page.tsx`) and not-found (`app/not-found.tsx`) routes; verify `app/samples/page.test.tsx`, `lib/illustrative.test.tsx`, and `npm test -w site` pass.

## 6. Documentation and attribution

- [x] 6.1 Update `README.md` to describe the Tailwind-styled site instead of Carbon; verify no remaining Carbon styling references in shipped docs (`grep -rn "Carbon" README.md apps/site --exclude-dir=out --exclude-dir=node_modules` finds none outside planning history).
- [x] 6.2 Update `THIRD_PARTY.md` (and `NOTICE` if required) for removed Carbon/IBM Plex and added Geist per its licence; verify `npm run release-check` passes.

## 7. Integration verification

- [x] 7.1 Run the full site verification suite — `npm test -w site`, `npm run typecheck -w site`, `npm run build -w site`, `npm run check:site-boundary`, `npm run check:bundle -w site`, `npm run check:export -w site` — and record the new first-load JS and CSS sizes; verify all commands pass and CSS dropped from ~1.2 MB to tens of KB.
- [x] 7.2 If the measured first-load JS is well below 450 KB, tighten `BUDGET_KB` in `apps/site/scripts/check-bundle.mjs` deliberately with a rationale comment; verify `npm run build -w site` and `npm run check:bundle -w site` pass at the new budget.
- [x] 7.3 Manually inspect the exported home, samples gallery, sample detail, method, and 404 pages in a browser at desktop and mobile widths for hierarchy, contrast, and overflow; verify command, coverage, and privacy guarantee are visible above the fold on the home page and status chips are labelled and readable.
