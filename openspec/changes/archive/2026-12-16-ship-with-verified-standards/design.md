# Design

## Context

See `proposal.md` — Why. Three facts shape the approach:

- The release gate rule in `crypto-standards-data` is unchanged by this work;
  it fails only because `cnsa-2-0` is `unverified`. Verifying the pin makes the
  rule pass as written, with no new state or severity tier.
- The primary document (`PP-26-3194`, October 2026 Ver. 2.2, 31 pages) is
  reachable through a text-extraction proxy while `media.defense.gov` returns
  HTTP 403 directly. Its text settles three of the four "known suspect" notes
  and is silent on the fourth.
- `report.json` already carries `standards.editions` with `verification` state,
  but `report.md` and `report.html` carry no edition list at all, and
  `profileSourceCitation()` in `src/lib/evaluate/profile.ts` — the helper
  written to format that list — is exported and never called.

## Goals / Non-Goals

**Goals:**

- Make the committed standards data state a verified pin with citable evidence.
- Make every report format disclose the same provenance facts.
- Leave the repository in a state where `verify-standards.mjs` passes because
  the data is checked, not because the check was relaxed.

**Non-Goals:**

- Changing what counts as a release blocker, or how unverified pins are scored.
- Deciding whether the P-256 strength rule is correct; it keeps its caveat.
- Any change to the shipped package name, version, or entry points.

## Decisions

### D1: Verify the source, do not re-model the gate

Alternatives considered: a third verification state (`corroborated`), a
per-rule confidence field gating `suspect` rules, or a consequence-based gate
that weights a pin by what cites it. All were rejected because the existing
binary rule becomes true once the document is read: adding states would encode
a permanent distinction to solve a temporary access problem, and would widen
the gate at ship time.

### D2: The pin names the document; the note names the route

The pin URL becomes the document (`.../CSI_CNSA_2.0__FAQ_v2.2.PDF`), not the
host it currently records. Because the file was reached through a
text-extraction proxy, the verification note states that route explicitly
alongside what was read (`§CNSA 2.0` algorithm table and `§Timeframe`).
Recording the proxy URL as the pin URL was rejected: the pin must identify the
authoritative document, and provenance about how we reached it belongs in the
evidence, not in the citation target.

`url` becomes required for every pin. All eleven pins already carry one; only
`cnsa-2-0` carries a bare host, so the tightening costs nothing and makes the
new requirement testable.

### D3: Clear only the caveats the document settles

The advisory states that SLH-DSA "is not part of CNSA and is not approved for
any use in NSS", that SHA-256 must not be used for KDF/DRBG purposes ("these
higher-level primitives should be composed of CNSA 2.0 hashes or block
ciphers"), and that the general-purpose hash is SHA-384 or SHA-512. Those three
notes can be replaced with a settled statement. The P-256 note stays: the
advisory says only that larger RSA/ECC sizes do not mitigate the threat, which
does not answer whether a P-256 use is a *strength gap* (Yellow) or simply a
non-approved algorithm. That framing remains a documented deviation from the
reference implementation.

### D4: One source list, rendered from the existing helper

`profileSourceCitation()` is completed rather than replaced, and the Markdown
and HTML renderers append a sources section at the end of the report (after the
measured-and-estimated section), listing each pinned edition with its edition
and verification state. Placement at the end preserves the inventory-first
order that `readiness-reports` already requires. Inline per-row citations stay
as they are; the new section answers "what editions does this report rely on",
which no per-row citation can.

This changes `test/golden/report.md` and `test/golden/report.html`, so the
goldens move in the same commit as the renderer.

### D5: Sample pages label verification state as sealed, and the envelopes are re-sealed

Every sample page renders `edition · verification` for all eleven pins from the
sealed envelope. Two fixes, both applied:

- The list is labelled as the standards state *at scan time*, so it never
  claims to be current.
- The fifteen envelopes are re-sealed at their recorded commits so the label
  matches reality again.

Rendering current data in the sample page instead was rejected: the envelope
would no longer be the single source for what the page claims, and the sealed
provenance would become half-live — exactly the ambiguity `sealed results are
never re-derived` exists to prevent.

### D6: Re-seal is deterministic, and its diff is checked

Each sample sidecar pins repository and commit, so the input tree is
reproducible. Re-sealing therefore must preserve verdict, grades, findings and
coverage, and change only `scanTime`, `target`, and the standards fields. The
re-seal is done as one pass and the diff is read against that expectation; a
changed verdict is a finding, not a refresh.

The two root example outputs under `samples/` are regenerated in the same pass.
They currently embed an absolute local path and the stale pin state; both are
wrong for a repository that will be public and linked from the README.

## Risks / Trade-offs

- **Proxy extraction may mis-order table text** → The three claims cleared in
  D3 are drawn from prose answers, not table cells, and each is cross-checked
  against at least one independent secondary source before the note is
  rewritten. The note records the route, so a later reader can re-check.
- **A sample repository has moved or its commit is gone** → Re-seal that sample
  from a local checkout of the same commit if available; otherwise leave the
  envelope and rely on the D5 label, recording the gap in the change. The label
  makes a skipped re-seal honest rather than wrong.
- **The editorial call in D3 is wrong** → The `verification` state is
  independent of rule wording: if a rule later proves wrong, the pin stays
  verified and the rule note is reopened. The gate does not hide that, because
  rule notes are data the release check reads for citations, not for opinion.
- **Tightening `url` to required breaks planted fixtures** → Tests that plant
  synthetic editions must supply a URL; the loader error message names the pin,
  so the failure is legible.

## Migration Plan

Order matters, because each step is verifiable on its own:

1. Pin and citations (data only) → `verify-standards.mjs` passes.
2. Suspect notes (data only) → standards tests still pass; site regenerates.
3. Report sources (CLI renderer) → goldens updated with the renderer.
4. Re-seal (data) → site build and tests pass against the new envelopes.
5. Invert the two state-documenting tests and correct the copy that narrates
   the old gate outcome.

Rollback: revert the data commit. The gate returns to blocking, which is the
safe direction — a reverted page claim is better than a shipped false one.
