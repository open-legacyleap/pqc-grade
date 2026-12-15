# Tasks

## 1. Brand foundation and chrome

- [x] 1.1 Extend `apps/site/app/globals.css` with root-route brand surface utilities/tokens using only the existing ink + violet ramps: ink-950 hero surface, lattice motif, accent highlights, and CSS motion keyframes; verify status variables and light surfaces are unchanged and `prefers-reduced-motion: reduce` disables all decorative animation while content stays visible.
- [x] 1.2 Add an over-hero variant to `SiteHeader` with a tiny client sentinel/IntersectionObserver wrapper that switches from transparent-over-dark to the solid white sticky bar after the hero; default to a legible solid state without JS and keep the `$0 Assessment` link visible and focusable. Verify with a component test covering both variants and keyboard focus, and confirm the header remains legible with JS disabled.
- [x] 1.3 Verify text/interactive contrast on the dark hero surface (ink-50, ink-200/300, accent-400 on ink-950, focus-visible and hover states) and adjust tokens if any pair fails AA; record the checked pairs in the change notes and run `npm run typecheck -w site` and `npm test -w site -- apps/site/components/navigation.test.tsx`.

## 2. Marketing plumbing and discovery assets

- [x] 2.1 Read the installed Next 16 docs under `apps/site/node_modules/next/dist/docs/` for metadata/image routes, then add OpenGraph/Twitter metadata and build-time preview image route(s) plus a favicon/app icon route under `apps/site/app/`, all derived from `SITE_BASE`/`SITE_BASE_PATH`. Verify `npm run build -w site && npm run check:export -w site` succeeds and generated metadata URLs stay under the base path.
- [x] 2.2 Add build-time `sitemap.xml` and `robots.txt` routes covering static routes and committed sample slugs from `getSamples()`, using the deployment base values. Verify the built `apps/site/out/` contains both files with base-path-prefixed URLs and add/extend a site test asserting the route list and prefix.
- [x] 2.3 Add a small clipboard-enhancement island for `CommandBlock` (client component or wrapper) with `navigator.clipboard` and a selection fallback, an accessible live-region success announcement, and no dependency on the control for the command to remain visible. Verify with a component test for copy success/fallback and confirm `npm run check:bundle -w site` stays at or under 200 KB gzipped.

## 3. Interactive sealed sample showcase

- [x] 3.1 Add a pure build-time helper (e.g. `apps/site/lib/showcase.ts`) that projects up to four most-recent committed samples into a compact sealed-only view model (slug/display label, verdict/profile, grades, coverage, counts, bounded findings/inventory with rule/basis/citation keys) without computing or deriving values. Verify with unit tests against committed envelopes that displayed values match sealed fields verbatim, the bound is respected, and no value is recomputed (including a test that the projection changes only when the sealed input changes).
- [x] 3.2 Build the `ExploreScan` client island (no external libraries): sample selector, sealed-status filter, finding selection with file/line/rule/basis/citation, and links to full sample reports, rendering the shared `IllustrativeStamp` exactly once inside each presented sample panel with only the active panel visible and neutral headings. Verify with component tests covering switching samples, filtering findings, one stamp per presented sample, no path/URL input controls, and verbatim sealed rendering; confirm `npm run typecheck -w site` and `npm run check:bundle -w site`.
- [x] 3.3 Integrate `ExploreScan` into the root route's "Explore a real scan" section using server-side projection from `getSamples()`, and remove or repurpose the old static teaser without breaking existing illustrative-label or hero contract assertions. Verify `npm test -w site -- apps/site/app/page.test.tsx` and the full site test suite pass.

## 4. Root route storytelling sections

- [x] 4.1 Add a "Why now" transition timeline section sourced from the pinned standards data via the existing `lib/standards.ts` path (2030 deprecated, 2035 disallowed) with standards attribution and the `$0 Assessment` path. Verify with a root-route test asserting the 2030/2035 dates, attribution, and assessment link.
- [x] 4.2 Add a "Built to be checked" credibility section covering determinism, per-rule citations, measured-versus-estimated results, zero runtime dependencies, Apache-2.0 licence, and not-examined surfaces, with links to Method, Rules, Standards, and Outputs. Verify the section text and link targets in `app/page.test.tsx`.
- [x] 4.3 Add an outputs showcase on the root route using real committed artifact content (report, CBOM, badge SVG rendered or referenced from the built package) with a repeated local-command CTA and assessment link, and confirm the local command remains the only scan-initiated call to action. Verify with a root-route test and `npm test -w site`.
- [x] 4.4 Recompose `apps/site/app/page.tsx` into the design order (dark hero → why now → showcase → credibility → outputs/CTA) while keeping the hero's install command, privacy/no-network copy, coverage statement, and neutral sample link intact, and ensure motion stays decorative/reduced-motion-safe. Verify `npm test -w site -- apps/site/app/page.test.tsx` and `npm run typecheck -w site`.

## 5. Integration verification

- [x] 5.1 Run the full site and repo verification: `npm test`, `npm run typecheck`, `npm run build`, `npm run check:bundle -w site`, `npm run check:export -w site`, and `npm run check:site-boundary`; confirm no boundary violation, no new runtime dependency, and the root-route bundle stays within budget.
- [x] 5.2 Inspect the exported root route at desktop and mobile widths (including with `prefers-reduced-motion` enabled and with JavaScript disabled) to confirm the above-fold contract, status-color exclusivity, illustrative stamp count per sample, and readable contrast; note any deviations before archive.

## Workflow follow-up

- Archive the change after review and verification pass, then sync the `web-site` spec.
