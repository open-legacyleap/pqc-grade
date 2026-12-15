# Proposal

## Why

PQC Grade's public site is technically solid and honest, but it reads like a
well-designed engineering document rather than a product that makes a visitor
stop and try it. Post-quantum readiness is a timely topic, and the site serves
three audiences at once — developers who should run the scan, engineering
leaders who should book the $0 assessment, and researchers evaluating the
method — yet only the command gets a real moment above the fold and the
product's most tangible artifact (a real sealed report) is buried below it.
Shared links also have no visual identity (no preview image, favicon, or
sitemap), so the site is indistinguishable in a feed.

The goal is a "proof-first" site: an owned ink + PQC-violet brand surface, a
dark hero band that makes the first screen memorable, an interactive sealed
sample showcase that lets all three audiences see the same evidence, and the
marketing plumbing (social cards, icons, copy button) that makes the site
shareable.

## What Changes

- **Brand visual language (palette clarification, not new hues).** Use the
  existing neutral ink scale and PQC violet accent more boldly: a dark hero
  band (ink-950 with a violet lattice motif), larger typographic and layout
  treatments, and decorative motion across the root route. Status hues remain
  exclusive to verdicts and severities. All animation honors
  `prefers-reduced-motion`, and text contrast is verified.
- **Root route restructured as a proof-first marketing page** while keeping
  the existing hero contract (local install command, privacy/no-network
  guarantee, coverage statement above the fold):
  - Dark hero band with the command terminal, copy-to-clipboard control, and
    secondary paths to the sample showcase and reference routes.
  - A "Why now" transition-timeline band citing the already-pinned standards
    data (deprecated after 2030, disallowed after 2035) and reinforcing the
    $0 assessment path.
  - An interactive "Explore a real scan" showcase over committed sealed
    samples: switch between samples, inspect findings and inventory, and view
    citations. It renders sealed data only — no re-derivation, no
    what-if verdict recomputation, and no scan surface. Each presented sample
    carries its illustrative statement.
  - A "Built to be checked" credibility strip for the researcher/OSS audience
    and an outputs showcase using real committed artifacts (report, CBOM,
    badge).
- **Marketing plumbing.** Build-time OpenGraph/Twitter metadata and preview
  images (per-route, with verdict-style cards for top samples), favicon/app
  icon, `sitemap.xml`, `robots.txt`, and a copy-to-clipboard control on the
  command block.
- **Implement within the static-export and boundary constraints.** Client
  interactivity is limited to small islands or zero-JS CSS patterns; the
  root-route first-load JS stays within the existing 200 KB gzipped budget
  (raising it would be a deliberate, documented decision).
- **Capability update.** Modify the `web-site` capability: clarify the
  neutral-visual requirement into an owned brand palette (ink + violet,
  dark surfaces, decorative motion) while retaining status-hue exclusivity;
  add requirements for the interactive sealed sample showcase, social
  metadata/assets, and motion accessibility.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-site`: the visual-language requirement is clarified to permit bold use
  of the neutral ink and PQC violet brand palette (dark hero surface,
  decorative violet motif, motion) while keeping status color exclusive to
  verdicts and severity; new requirements cover the interactive sealed sample
  showcase on the root route, site discovery metadata (social preview images,
  icon, sitemap/robots), and reduced-motion accessibility.

## Impact

- Affected code: `apps/site/app/page.tsx` and new home sections/components,
  `apps/site/app/globals.css` (brand tokens/surfaces/motion),
  `apps/site/app/layout.tsx` (metadata, icons), `apps/site/components/*`
  (command block copy control, timeline, showcase, trust strip),
  `apps/site/app/samples/*` where the showcase reuses shared presentation, and
  build-time asset generation under `apps/site/scripts/` or Next metadata
  routes. Existing content routes (`method`, `rules`, `standards`, `outputs`,
  `samples`) keep their light surfaces and content; only shared chrome and
  the brand may change.
- Spec/tests: `web-site` delta; existing `app/page.test.tsx` hero and
  illustrative-label assertions; new tests for showcase sealed-only behavior,
  per-sample stamps, metadata/assets, and motion accessibility. Bundle and
  boundary checks must continue to pass.
- No CLI behavior, dependency, or data changes; no new runtime dependencies
  required.
