# Design

## Context

See `proposal.md` for motivation. Current constraints that shape the approach:

- `apps/site` is a Next.js static export (`output: "export"`, trailing slash,
  base path from `lib/base-path.ts`). No server runtime, no request-time I/O,
  no scan surface. Served code (`app`, `components`, `lib`) may not import
  `fs`/`child_process` or CLI source; `scripts/` owns build-time filesystem
  work.
- Design tokens already live in `apps/site/app/globals.css`: a neutral ink
  scale, a PQC violet accent ramp (base `#6425d0`), and light-surface status
  pairs meeting AA contrast. Status color is currently reserved by the
  `web-site` spec.
- Root-route first-load JS is ~176 KB gzipped against a 200 KB budget
  (`scripts/check-bundle.mjs`), leaving ~24 KB of headroom. The site currently
  ships no client components; `CommandBlock` deliberately has no clipboard
  behavior.
- Committed samples total ~1.6 MB; individual envelopes range from a few KB
  to most of 100 KB. `getSamples()` and the generated manifest are
  build-time data; the illustrative stamp must appear once per presented
  sample in a view, and sealed values must never be re-derived.
- `app/page.test.tsx` pins hero copy (command, privacy/no-network, coverage,
  sample-report link wording, neutral chrome headings, illustrative stamp in
  the teaser).

## Goals / Non-Goals

**Goals:**

- Establish an owned ink + violet brand surface with a dark hero band on the
  root route and bold typography/motif/motion, without forking the status
  color system or darkening the whole site.
- Give all three audiences a clear path from the root route using one shared
  proof artifact (software-sealed sample report).
- Add shareable discovery assets (social cards, icon, sitemap/robots) and a
  working copy control without breaking the static-export or boundary model.
- Keep the root route inside the existing 200 KB JS budget and keep all motion
  accessible.

**Non-Goals:**

- No full dark theme for content/report routes; they stay on the existing
  light surfaces.
- No live scan input, no client-side analysis, no network calls at runtime.
- No what-if verdict recomputation or migration simulator over samples.
- No new runtime dependencies (no animation/chart libraries); no CLI or data
  changes.
- No new committed sample types or schema changes.

## Decisions

### D1. Brand palette and surface system (option B, as agreed)

Treat ink + PQC violet as the owned brand palette and allow them to carry
identity boldly. The dark hero is a **band on the root route only**
(`bg-ink-950`, ink-50/ink-300 text, accent-400 highlights) with a decorative
lattice motif built from CSS gradients/SVG rather than raster art. Content
routes and all report/sample surfaces remain light, so the light-tuned status
palette stays untouched and AA-tested. Status hues remain exclusive to
verdicts/severities on every surface.

Alternatives considered: strictly-white minimalism (rejected: insufficient
"wow" for the goal); full dark theme (rejected: large contrast/test/status
fork across dense report pages); new brand hues/gradients (rejected in favor
of clarifying the existing palette).

### D2. Header over the dark hero

Keep one shared `SiteHeader` API. On non-home routes it stays the current
white sticky bar. On the home route it renders in an "over-hero" variant:
transparent/ink text while over the dark band, switching to the solid white
bar once the hero scrolls out, detected with a sentinel + IntersectionObserver
in a tiny client wrapper (no dependencies). This is a progressive enhancement
— without JS the header remains legible via a default solid state. The $0
Assessment link stays visible and legible in both states.

Alternative: keep the header permanently white (simpler, zero JS) is an
acceptable fallback if the transparent variant cannot meet contrast.

### D3. Root route composition

Sections in order, all preserving the current hero contract in the first
section:

1. **Hero (dark band):** eyebrow, headline, lede, command terminal with
   copy-to-clipboard, Node requirement, release coverage line, privacy and
   coverage assurances, secondary link to sample reports, and a visual
   terminal/scan motif. The command remains the only scan-initiated CTA.
2. **Why now (light):** transition timeline (2030 deprecated / 2035
   disallowed) sourced from the pinned standards data via the existing
   `getStandardsData()` path, alongside the $0 assessment path.
3. **Explore a real scan (light, flagship island):** interactive sealed
   sample showcase (D4).
4. **Built to be checked (light):** researcher/OSS credibility strip —
   determinism, citations, measured-vs-estimated, zero deps, licence,
   not-examined disclosure — linking to Method/Rules/Standards/Outputs.
5. **Outputs showcase + final CTA (light):** real committed artifact shapes
   (report, CBOM, badge SVG) and repeated run/assessment actions.

Above-the-fold copy assertions remain satisfied by section 1; headings stay
neutral about illustrative labeling (stamp remains at sample level).

### D4. "Explore a real scan" architecture — sealed-only, minimal JS

Build a small client island `ExploreScan` (React state, no external libs)
fed a **compact sealed projection** prepared on the server at build time by a
pure helper (e.g. `lib/showcase.ts`): only verbatim fields from committed
envelopes (sample slug/display label, sealed verdict/profile/grades/coverage,
counts, a bounded list of findings/inventory rows with rule/citation keys).
The projection never computes or derives a value — selection/ordering/
filtering only. Limit the showcase to a small curated set (up to four samples
ordered by sealed scan time) so the serialized payload stays well under the JS
budget.

Interaction model: sample selector, severity/PQC filter, finding selection
revealing file/line/rule/basis/citation. Each sample panel renders the shared
`IllustrativeStamp` once, so exactly one illustrative statement is present
per presented sample and only the active one is visible. This avoids the
spec's sample-labeling edge cases and keeps headings neutral.

Interactions that would recompute a verdict (profile toggle, "fix this"
simulation) are explicitly out of scope; they would violate the sealed-result
requirement. CSS/HTML hints (`<details>`, `:checked`) are used where no state
is needed to keep JS small.

Alternative: zero-JS radio-tab panels — rejected for the full showcase because
serializing all panels into the home HTML bloats the page; small client island
keeps the payload compact and interactions richer.

### D5. Marketing plumbing at build time

- **Metadata:** extend root `metadata` with OpenGraph/Twitter fields derived
  from `SITE_BASE`; per-route metadata uses the same base. Next's static
  build-time image routes (`opengraph-image`, `icon`) generate PNG/SVG assets
  during export; sample detail OG cards may be generated per sealed slug using
  only sealed values. All generated URLs stay within the base path and pass
  `assert-export.mjs`.
- **Copy control:** `CommandBlock` becomes/accepts a small client enhancement
  (or wraps a tiny island) that copies the command via `navigator.clipboard`
  with a text-selection fallback; the command remains visible and usable with
  JS disabled. Success state is announced accessibly (live region/status).
- **Discovery files:** build-time `sitemap.xml` and `robots.txt` using
  `SITE_BASE`, covering static routes and committed sample routes.

### D6. Motion and accessibility

Motion is CSS-based (hero scan pulse, subtle lattice drift, reveal
transitions), restricted to decorative elements and disabled under
`prefers-reduced-motion: reduce` (transitions/animations turned off, content
fully visible by default). Animations never hide content or status. Contrast
is verified for ink-50/ink-300/accent-400 on ink-950 and for all interactive
states; focus-visible styling is preserved.

### D7. Verification and constraints

- Keep `web-site` boundary: client islands import only `components/ui` and
  pure `lib/*`; no `fs`/`child_process`/CLI. Build-time assets live in
  `scripts/` or Next metadata routes only.
- Bundle: measure root first-load JS; stay <= 200 KB gzipped. If a genuine
  need exceeds it, raise the budget deliberately in its own change with a
  documented reason rather than silently.
- Tests: extend `app/page.test.tsx` for preserved hero contract and new
  sections; add tests for the sealed-only projection/verbatim rendering and
  one-stamp-per-presented-sample across the showcase; metadata/icon/sitemap
  generation tests where feasible; keep existing illustrative/boundary/bundle
  checks green. Follow `apps/site/AGENTS.md` and the installed Next 16 docs
  for metadata/image route APIs.
- Rollout order (detailed as tasks later): (1) brand tokens/surfaces/header/
  motion + plumbing (icon, OG, sitemap, copy); (2) flagship showcase and
  sample presentation reuse; (3) Why-now timeline, trust strip, outputs
  showcase, polish and test hardening.

## Risks / Trade-offs

- [Contrast of accent/text on ink-950] → verify ratios for every dark-surface
  text treatment; adjust to ink-50/ink-200 and accent-400 before shipping.
- [Interactive showcase pushes root JS over budget] → compact projection,
  no libraries, measure with `check:bundle`; keep non-interactive sections
  server-rendered. Fallback is CSS-only tabs + trimmed showcase.
- [Illustrative-statement repetition or omission across sample tabs] →
  render the shared stamp inside each active sample panel and assert per-sample
  count in tests; keep headings neutral.
- [OG image generation adds build complexity or breaches export assertions] →
  use static build-time metadata routes validated by `assert-export`; keep
  generated URLs base-path-aware; fallback to a single site OG card if
  per-sample generation proves brittle.
- [Transparent header illegible over hero or causes layout/focus issues] →
  progressive-enhancement default solid header; test both states and keyboard
  focus; fallback to white header per D2.
- [Showcase being mistaken for a scan or live verdict] → no inputs accept
  targets/URLs, no recomputation, seal provenance/illustrative stamp visible,
  links point to full sealed report.
