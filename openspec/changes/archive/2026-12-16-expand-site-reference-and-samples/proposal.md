# Proposal

## Why

The site's four routes leave most of the product's substance in the repository:
the detector rules, cited standards, output formats, and the full sealed scan
record are not published, and the single sample is a synthetic fixture whose
absolute local path leaks into the rendered report. Visitors cannot inspect
what the scanner looks for, what it cites, or what a real scan actually
produces, and the site offers no path from a finding to its rule or standard.

## What Changes

- Add a `/rules/` route: a build-time-generated catalog of detection and
  inventory rules (surface/language, kind, severity, description, citation;
  raw patterns not published), plus the language support/coverage matrix.
- Add a `/standards/` route: pinned standards editions with edition dates,
  URLs, and verification state; algorithm status tables per profile; SEC-12
  red/yellow strength rules; and the PQC snapshot version/staleness. Disclose
  the unverified CNSA 2.0 advisory pin on the row and in the Method page.
- Add an `/outputs/` route: JSON, Markdown and HTML reports, CycloneDX 1.6
  CBOM, badge, and the local CI workflow snippet.
- Expand `/method/` into the full grading model: grade tables for SEC-11,
  SEC-12 and SEC-13, verdict derivation order and withholding rules, scoring
  conventions (weights, exposure-zero cap, high-readiness threshold), worked
  examples, measured-versus-estimated, and not-examined surfaces; link to the
  Rules and Standards routes.
- Render the full sealed envelope on sample detail routes: add libraries,
  suppressed matches, hybrid credits, standards provenance, optional score,
  skipped/unread coverage, and per-finding citation/use/family. Link
  findings and inventory entries to the reference pages where applicable.
- Enrich the sample gallery rows with coverage counts, red/yellow tallies,
  detected languages, and provenance.
- Support real-repository samples and provenance: allow an optional
  committed sample metadata sidecar (repository, commit, URL, display label)
  joined into the samples manifest at build time, while keeping the envelope
  itself untouched scanner output. The existing fixture sample displays a
  stable provenance label rather than an absolute local path.
- Expand the shared navigation and footer to include Rules, Standards,
  Outputs, GitHub (once a canonical repository URL is set), and a header
  **$0 Assessment** external link to
  `https://www.legacyleap.ai/legacy-codebase-assessment`. Update the home
  route with a release coverage line, a richer sample teaser, and links into
  the new reference routes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-site`: adds requirements for the rules, standards and outputs routes,
  expanded method content, fuller sealed-sample rendering and provenance,
  reference cross-links, and expanded navigation including the external
  assessment link; clarifies that the external assessment CTA does not
  violate the marketing route's local-command-only scan CTA rule.

## Impact

- `apps/site/app/**` new routes and pages, updated home, method, samples
  gallery and sample detail routes, tests.
- `apps/site/components/**` shared header/footer navigation, new presentation
  components for catalog tables/sections.
- `apps/site/scripts/**` new build-time manifests generated from
  `apps/cli/data/**` and sample metadata sidecars; existing sample manifest
  generator extended.
- `apps/site/lib/**` delivery-safe modules for generated rule/standards data
  and sample provenance; generated manifests under `apps/site/lib/generated/`.
- `apps/site/samples/**` new committed sealed samples and optional metadata
  sidecars.
- `openspec/specs/web-site/spec.md` via the change's delta spec.
- No CLI code, result schema, or scan behavior changes; the served graph
  remains free of `fs`/`child_process` and CLI imports.
