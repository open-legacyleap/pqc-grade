# Tasks

## 1. Generated reference data

- [x] 1.1 Add a build-time generator under `apps/site/scripts/` that reads `apps/cli/data/rules/*.json` and `language-gates.json` and emits a delivery-safe generated TS manifest (detection + inventory rules without raw regex sources, language coverage matrix); verify generator tests assert every committed rule row with citation is represented and that no raw `pattern.source` appears in output
- [x] 1.2 Add a build-time generator under `apps/site/scripts/` that reads `apps/cli/data/standards/*.json` and emits generated TS manifests for editions (with verification state), profile status tables, strength rules, and PQC snapshot metadata; verify generator tests assert every edition/status/strength row and citation is present
- [x] 1.3 Wire the reference generators into the site prebuild alongside `build-samples-manifest.mjs` and add delivery-safe guard modules under `apps/site/lib/`; verify `npm run prebuild -w site` regenerates manifests and `npm run check:site-boundary` passes
- [x] 1.4 Add tests asserting generated manifests stay in sync with `apps/cli/data` sources; verify targeted vitest run passes

## 2. Rules route

- [x] 2.1 Add `/rules/` route listing every detection and inventory rule with surface, kind, severity/classification, description, citation, and anchor `#rule-<id>`, grouped by surface family, without publishing raw patterns; verify route test asserts rule rows, citations, anchors, and absence of pattern sources
- [x] 2.2 Add the language support/coverage matrix from generated language-gate data to `/rules/`; verify route test asserts enabled languages and uncovered languages render
- [x] 2.3 Add metadata and styling consistent with neutral visual language (status chips only for severity where applicable); verify route test and contrast/status conventions still hold

## 3. Standards route

- [x] 3.1 Add `/standards/` route rendering pinned editions with title, edition date, URL, and verification state; unverified pins labelled unverified; verify route test asserts unverified CNSA row carries its label and URL
- [x] 3.2 Render NIST and CNSA 2.0 algorithm status tables with per-row citations and anchors, SEC-12 red/yellow strength rules, and PQC snapshot version/date/staleness; verify route test asserts rows, citations, and snapshot info
- [x] 3.3 Add metadata and export-anchor tests; verify targeted site tests pass

## 4. Outputs route

- [x] 4.1 Add `/outputs/` route documenting JSON, Markdown and HTML reports, CycloneDX 1.6 CBOM, badge behavior, and the local CI workflow snippet from committed docs; verify route test asserts each output section and that no scan input exists
- [x] 4.2 Add metadata; verify route test passes

## 5. Method expansion

- [x] 5.1 Expand `/method/` with SEC-11/12/13 grade tables, verdict derivation order and withholding rules, and worked examples sourced from `docs/grading.md`; verify route tests assert grade tables, verdict order, and example content
- [x] 5.2 Add scoring conventions (weights, exposure-zero cap, high-readiness threshold) and link to `/rules/` and `/standards/`; verify route test asserts weights, cap, threshold, and links
- [x] 5.3 Disclose the unverified CNSA 2.0 pin on `/method/` alongside the existing profile description; verify route test asserts the disclosure and that existing method requirements remain covered

## 6. Samples: provenance and full envelope

- [x] 6.1 Extend the sample manifest generator to join optional `apps/site/samples/<name>.meta.json` sidecars (repository, commit, url, display label) without modifying envelopes, and add delivery-safe provenance types/guards; verify unit tests cover samples with and without sidecars and invalid sidecars fail the build
- [x] 6.2 Add stable target display labeling so no absolute local filesystem path renders when a sidecar label exists or by basename fallback; verify route tests assert no absolute path in gallery/detail output and sidecar labels win
- [x] 6.3 Extend `lib/envelope.ts` and sample detail rendering to show libraries, suppressed matches, hybrid credits, standards provenance, optional score, skipped/unread coverage, and finding citation/use/family; verify detail route tests assert each added section renders sealed values verbatim
- [x] 6.4 Enrich gallery rows with red/yellow tallies, detected languages, coverage counts, and provenance links when present; verify gallery test asserts rows labelled illustrative before values with added fields
- [x] 6.5 Add reference cross-links from findings to `/rules/#rule-<id>` and citations to `/standards/#<anchor>` only when the anchor exists in generated data, with plain-text fallback; verify tests cover matched and unmatched anchors
- [x] 6.6 Create sidecar metadata for the existing fixture sample and update its display label; verify build/render shows a stable label
- [x] 6.7 Seal at least one real public-repository sample using the existing seal workflow with a provenance sidecar; verify generated manifest includes it ordered by sealed scan time and gallery/detail render provenance links

## 7. Navigation, footer, home, and assessment link

- [x] 7.1 Update the shared header nav to include Samples, Method, Rules, Standards, Outputs, conditional GitHub link when a canonical repository URL is configured, and an external **$0 Assessment** anchor to `https://www.legacyleap.ai/legacy-codebase-assessment` with safe external-link attributes; verify shared header test asserts routes and exact href/label on every route
- [x] 7.2 Update the shared footer with primary routes and existing license/attribution line; verify footer test asserts links
- [x] 7.3 Add the release coverage summary line, richer sample teaser fields, and links into `/rules/` and `/standards/` on the home route; verify home page test asserts coverage line and new links while keeping hero command/privacy/coverage requirements
- [x] 7.4 Ensure no reference-product name appears in any added code, comments, copy, or tests and only the approved label/URL are added; verify `npm run release-check` passes

## 8. Integration checks

- [x] 8.1 Run `npm run typecheck` and `npm test`; verify all CLI and site tests pass
- [x] 8.2 Run `npm run build` and `npm run check:bundle -w site`, `npm run check:export -w site`, `npm run check:site-boundary`; verify static export succeeds within bundle budget and boundary holds
- [x] 8.3 Run `npm run release-check` and confirm sample manifest validity; verify clean gate

## Workflow follow-up

- Archive the change after review and implementation are complete.
- Verify the archived result.
