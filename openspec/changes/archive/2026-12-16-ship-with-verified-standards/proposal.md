# Proposal

## Why

One pinned standards edition — the NSA CNSA 2.0 FAQ — is marked `unverified`,
and `crypto-standards-data` forbids shipping a release while any pin is
unverified. That single row is the only thing standing between the repository
and its first npm release, and it is also the reason three strength rules stay
flagged "known suspect" with no path to resolution.

The primary document is now retrievable: `PP-26-3194`, October 2026 Ver. 2.2,
31 pages, reached through a text-extraction proxy while the direct host still
returns HTTP 403. The doubt can therefore be retired, not designed around. The
existing gate rule then passes as written, so no new verification state or
severity tier is needed.

## What Changes

- Verify the CNSA 2.0 pin against the primary document and record it as
  verified, with the document URL, the retrieval date, and what was read. State
  the retrieval route honestly (proxy text extraction; direct host 403).
- Drop the "secondary-sourced; primary not verified" qualifier from the five
  citations that carry it: the CNSA profile citation and the four strength-rule
  citations.
- Resolve three of the four "known suspect" notes on primary evidence — SLH-DSA
  is excluded from CNSA, SHA-256 is not approved in a KDF, SHA-256 is not the
  suite hash for signing. Keep the P-256 note: the advisory does not speak to
  whether a P-256 use is a strength gap, so that stays a documented deviation.
- Make Markdown and HTML reports state the profile's source editions and their
  verification state, reviving the unused `profileSourceCitation` helper. This
  closes the already-specified but unmet "Edition shown in output" scenario and
  brings the human-readable formats in line with the JSON report.
- Re-seal the 15 committed sample envelopes at their recorded commits, so no
  published sample page states a verification state the data no longer holds.
- Invert the two tests that assert the pin is unverified, and update the copy
  that narrates the old gate outcome: the site standards page disclosure, the
  method route wording, and `docs/verification.md`.

Not changing: the release-gate rule. "A release MUST NOT ship while any pinned
edition is marked unverified" passes unchanged once the pin verifies.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `crypto-standards-data`: the edition-pin data contract — each pin records the
  URL of the document actually checked rather than a bare host, plus the
  verification evidence — and the "edition shown in output" scenario, which is
  unmet for Markdown and HTML today.
- `readiness-reports`: a new requirement that every report format states the
  profile's source editions and their verification state, so the three formats
  carry the same provenance facts.
- `web-site`: the method and standards route requirements that hard-code the
  unverified CNSA pin as content, rather than requiring the current verification
  state of every pin to be shown.

## Impact

- **Data:** `data/standards/editions.json` (pin state, URL, note),
  `strength-rules.json` (4 citations and 3 suspect notes), `status-cnsa2.json`
  (1 profile citation).
- **CLI:** `src/lib/output/markdown.ts`, `src/lib/output/html.ts`,
  `src/lib/evaluate/profile.ts` (revive `profileSourceCitation`), possibly
  `src/types.ts` if the pin gains a field.
- **Reports:** the sources section changes `test/golden/report.md` and
  `test/golden/report.html`; the root `samples/*` example outputs are stale in
  the same way.
- **Site:** 15 envelopes under `apps/site/samples/` re-sealed,
  `app/standards/page.tsx` disclosure copy, `lib/reference.test.ts` and the
  standards page tests.
- **Tests:** `test/standards-data.test.ts` currently asserts the real data
  blocks on the CNSA pin; that assertion inverts.
- **Docs:** `apps/cli/docs/verification.md` (NOT VERIFIED row, gate
  description, "task 2.3 stays open").
- **Out of scope, separate change:** `SITE_BASE` and Pages enablement, the
  publish workflow's release-gate path and workspace-scoped publish, and npm
  token versus OIDC trusted publishing. Those remain prerequisites for a live
  site and a publish, but they do not change any spec-level behavior.
