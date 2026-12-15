# Design

## Context

See `proposal.md — Why`. The site is a static Next.js export (`apps/site`)
whose served graph (`app/`, `components/`, `lib/`) must not import `fs`,
`child_process`, or CLI code; a build-time check enforces this. The existing
sample pipeline already establishes the pattern: `scripts/seal-sample.mjs`
scans a target, `scripts/build-samples-manifest.mjs` validates envelopes with
ajv against `apps/cli/schemas/result.schema.json` and emits a generated TS
manifest, and `lib/samples.ts` renders sealed values verbatim. Rule and
standards data are committed JSON under `apps/cli/data/`, with every row
carrying a citation. Tailwind theme tokens reserve status color for verdicts
and severities; the reference pages must stay neutral except for status chips.

Constraints: no server runtime, deployment base path single-sourced in
`lib/base-path.ts`, 200 KB gzipped first-load JS budget, and the brand grep
must stay clean.

## Goals / Non-Goals

**Goals:**

- Publish the rule catalog, standards data, grading-model detail, and output
  documentation from committed repository data with no hand-maintained
  duplication in the served graph.
- Render the full sealed envelope and support real-repository sample
  provenance without altering scanner output or result schema.
- Give every report row a path to its defining rule/standard where one exists.
- Extend shared navigation and footer consistently across all routes,
  including the external assessment link.

**Non-Goals:**

- No CLI changes, result-schema changes, scoring changes, or new API surface.
- No scan surface, no client-side search requirement in the first cut (a
  static, anchor-based catalog is sufficient; a small client filter is an
  optional follow-on if bundle budget permits), no per-rule detail routes.
- No name or copy from the reference product; all content is written from
  this repo's docs and data.

## Decisions

1. **Build-time generated reference manifests.** Add scripts under
   `apps/site/scripts/` that read `apps/cli/data/rules/*.json`,
   `standards/*.json`, and `language-gates.json` and emit committed/generated
   TS modules under `apps/site/lib/generated/`. Delivery-safe `lib/*`
   modules shape/guard the data without filesystem access. Prebuild runs the
   generators before `next build`, matching the samples manifest flow.
   *Alternatives:* import JSON directly from `apps/cli/data` in components
   (violates boundary / crosses app root); duplicate data in site files
   (drifts from source of truth). Chosen: generator keeps source of truth in
   `apps/cli/data`.

2. **Rule catalog content.** Publish rule id, surface, kind, severity or
   classification, description, and citation; omit raw regex sources and
   internal engine tuning. Language matrix comes from `language-gates.json`
   plus `languages.json` source/uncovered lists. Group rows by surface family
   with anchors (`#rule-<id>`).

3. **Standards page with honest verification state.** Render cases from
   `editions.json` including `verification`, `edition`, and `url`; render
   `status-nist.json` / `status-cnsa2.json` rows with citations and
   strength rules. Unverified pins get a warning status chip and an explicit
   sentence; Method's CNSA section carries the same disclosure link.
   *Alternative:* hide verification state (dishonest, contradicts release
   gate). Chosen: disclose.

4. **Method expansion sources content from existing docs and scoring data.**
   Grade tables, verdict order/withholding rules, and worked examples derive
   from `docs/grading.md` and `standards/scoring.json`; keep tests asserting
   key statements (e.g., thresholds, weights, cap) stay aligned. No new JSON
   data file is introduced just for page copy.

5. **Sample provenance via optional committed sidecar.** Add
   `apps/site/samples/<name>.meta.json` (repository, commit, url, display
   label) optional per sample. The manifest generator joins sidecar metadata
   when present; envelopes remain untouched scanner output. The gallery and
   detail page render provenance when present. *Alternatives:* add fields to
   the CLI result schema (CLI scope change; scanner does not know repo
   metadata); mutate envelope target at seal time (violates verbatim sealed
   output); sidecar chosen.

6. **Stable target display label.** When a sidecar supplies a display label
   use it; otherwise derive a stable label from the envelope target basename
   (for the fixture sample, the fixture directory name) rather than showing
   an absolute local path. Sealed verdict, grades, counts, and inventory
   values continue to render verbatim — display labeling applies only to the
   provenance target string, not scored values.

7. **Full envelope rendering.** Add sections for libraries (with `pqcPath`
   and snapshot source), suppressed (total + matches with reasons), hybrid
   credits, standards provenance (version, editions, snapshot
   version/date/staleness), optional estimated score, skipped counts/reasons,
   and unread candidates. Findings gain citation link and use/family fields
   already present in the envelope contract. Update `lib/envelope.ts`
   structural types where fields were previously omitted.

8. **Reference cross-links.** Link findings by rule id to
   `/rules/#rule-<id>` when that id is present in the generated rule catalog;
   link inventory status citations and finding citations to the standards page
   anchors (`/standards/#edition-<id>` or algorithm row anchors) when the
   document resolves to a pinned edition. Render links only when the anchor
   exists in generated data; unknown ids fall back to plain text so builds
   never emit dead anchors.

9. **Shared header/footer.** Header nav: Samples, Method, Rules, Standards,
   Outputs, optional GitHub link only when a canonical repo URL is
   configured, and an external `$0 Assessment` anchor to
   `https://www.legacyleap.ai/legacy-codebase-assessment`
   (`target="_blank"` with `rel="noopener noreferrer"`). Footer carries the
   primary routes plus license/attribution. Keep everything server-rendered;
   use `Metadata` per route.

10. **Samples expanded for real targets.** Seal one or more real public
    repositories (candidates already scanned in `docs/comparison.md`) using
    the existing seal workflow; each with a sidecar naming repo/commit/url.
    Keep the fixture sample. The exact repo set is a content choice that does
    not change architecture.

11. **Tests.** Route tests mirror existing page tests (markup assertions for
    key sections/links, unverified disclosure, assessment link href, no raw
    regex exposure, no absolute path rendered); generator/unit tests assert
    manifest completeness and citation presence; boundary/bundle checks remain
    unchanged.

## Risks / Trade-offs

- **[Generated manifests drift from CLI data]** → Prebuild regenerates them
  on every build; tests compare generated content against source data and
  fail on mismatch, matching the existing samples manifest approach.
- **[First-load JS budget]** → Reference routes are static/server components
  by default; defer any client filter and check `npm run check:bundle -w
  site` after build.
- **[Brand grep failure]** → No reference-product name in code, comments,
  docs, or tests; only the external URL/label approved by the spec.
- **[Unverified CNSA data published]** → Clearly labelled unverified on
  Standards and Method; does not change the existing release gate.
- **[Absolute path or provenance mislabel]** → Sidecar display label wins;
  test asserts no `/Users/...`-style absolute path renders; display-only
  label is documented as not a re-derivation of sealed scored values.
- **[Dead cross-links if ids change]** → Cross-links generated only when
  anchor exists in generated catalogs.

## Migration Plan

Additive static routes and generated manifests; no data migration. Rollback
is removing the new routes/manifest scripts and reverting the sample contract
additions.

## Open Questions

- Canonical public repository URL for the header GitHub link is not yet
  configured (`package.json` has no repository field and no git remote is
  set). The link stays absent until the URL is known; this does not block
  the rest of the change.
- Which public repositories to seal as the first real samples; candidates in
  `docs/comparison.md` are sufficient defaults.
