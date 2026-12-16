# Design

## Context

See `proposal.md — Why` and this change's `specs/web-site/spec.md`. Relevant
current state:

- `apps/site/components/illustrative-stamp.tsx` exports a single
  `IllustrativeStamp` that renders a bordered, tinted paragraph
  (`data-testid="illustrative-stamp"`, class `illustrative-stamp`) and is
  composed by the gallery row, the sample detail header, and each home
  showcase panel.
- `apps/site/components/ui/callout.tsx` already provides the neutral notice
  panel (same classes the stamp hand-rolls) and is used elsewhere for
  coverage notices.
- The gallery (`apps/site/app/samples/page.tsx`) renders 15 committed
  samples as `<li class="sample-row">` cards; each row's stamp precedes
  `[data-testid="sample-verdict"]`.
- Tests pin the per-row full statement: `apps/site/lib/illustrative.test.tsx`
  (one stamp per gallery row), `apps/site/app/samples/page.test.tsx`
  (label precedes verdict on every row; `.max-w-prose` intro must not match
  `/illustrative/i`). Home and detail tests assert the stamp on those views.
- `apps/site/lib/samples.ts` validates every envelope against
  `SUPPORTED_TOOL_VERSION = "0.1.0"` and orders samples by
  `envelope.scanTime` descending.

## Goals / Non-Goals

**Goals:**

- Exactly one visible illustrative statement per multi-sample view, in a
  dedicated notice that is not part of page chrome.
- A compact per-row marker that preserves the "label before the score"
  document order.
- Single-sample views (detail route, home showcase panel) keep the full
  statement and their existing tests unchanged.
- Deterministic static-export output: no locale-, timezone-, or
  data-order-dependent rendering.

**Non-Goals:**

- No change to the sample set, envelopes, sidecars, routes, metadata, or the
  build/export pipeline.
- No new label variant per verdict or per sample; the notice is one sentence.
- No attempt to unify the home showcase or detail markup with the gallery
  beyond sharing primitives.

## Decisions

1. **Three explicit exports, not one variant prop.** `illustrative-stamp.tsx`
   keeps `IllustrativeStamp` (full statement, `data-testid="illustrative-stamp"`)
   for single-sample views and adds `IllustrativeNotice`
   (`data-testid="illustrative-notice"`) and `IllustrativeMarker`
   (`data-testid="illustrative-marker"`). *Alternative:* one component with a
   `variant="full" | "compact"` prop — rejected because it lets a caller
   render the full stamp in the gallery again and keeps the policy implicit at
   the call site. Distinct exports make the multiplicity decision visible
   where it is made.

2. **The notice is a sibling of the intro, not part of it.** On the gallery it
   renders after the `.max-w-prose` intro block and before the `<ul>` grid, as
   a `Callout` with the title "Illustrative samples." This satisfies the
   spec's "dedicated notice outside page chrome" and keeps the existing
   neutral-chrome assertion (`intro.textContent` must not match
   `/illustrative/i`) meaningful rather than weakened. *Alternative:* folding
   the sentence into the intro copy — rejected because it contradicts the
   spec's chrome rule and would require deleting a useful test.

3. **Marker is an eyebrow, not a chip or a box.** A `<p>` styled like the
   site's eyebrow labels (mono, uppercase, small, muted) as the row's first
   element, above the `<h2>`. It has no border, tint, or icon. Fifteen
   classification labels read as labels; fifteen pills would still read as
   callouts. *Alternatives:* a status-chip pill (rejected: status colors are
   reserved for verdicts, and the shape implies severity); appending the label
   to the verdict line (rejected: buries a label whose position before the
   score is the guarantee).

4. **The statement keeps its three guarded phrases.** Notice copy:
   "Illustrative samples. Each row is a sealed real scan of a public
   repository at the recorded commit — not a verdict on the project and not a
   customer scan." Keeping "Illustrative sample", "not a verdict on the
   project", and "not a customer scan" verbatim lets the existing guards stay
   meaningful instead of being rewritten into new phrases each time the copy
   changes. The scanner version is omitted: it is a site/CLI contract
   constant (`SUPPORTED_TOOL_VERSION`), every detail page already states it
   per report, and putting it in the notice adds a second place to update on
   a release.

5. **Seal date moves to the provenance line.** Each row appends
   `sealed <date>` to its existing repository/commit line, as
   `<time dateTime={envelope.scanTime}>{envelope.scanTime.slice(0, 10)}</time>`.
   Slicing the ISO string is deliberate: `toLocaleDateString` would make
   static-export output depend on build-machine locale and timezone. The
   gallery is ordered by sealed scan time, so the date makes the ordering
   legible; millisecond precision remains on the detail page's stamp.

6. **`IllustrativeStamp` composes `Callout`.** This removes the duplicated
   border/tint/left-rule classes from the stamp. The rendered node changes
   from `<p>` to `Callout`'s `<div>`; no CSS selector or test depends on the
   tag, only on `data-testid` and text content.

7. **Test contract for the gallery.** `illustrative-stamp` stays reserved for
   single-sample views. Gallery assertions become: exactly one
   `illustrative-notice` in the view; the notice is not inside
   `.max-w-prose`; one `illustrative-marker` per `li.sample-row`; and the
   marker sits before `[data-testid="sample-verdict"]` in document order.
   Home, detail, and `explore-scan` tests are untouched.

## Risks / Trade-offs

- **[A screenshot of one card loses the full disclaimer]** → The row is not a
  shareable surface; the shareable artifact is the detail route, which keeps
  the full stamp. The marker still classifies every row.
- **[The notice becomes a single skipped banner]** → It is the only tinted
  callout between the intro and the grid, so there is nothing competing with
  it, and the per-row marker keeps the classification adjacent to each score.
- **[Notice copy drifts from the spec wording]** → Tests assert the three
  guarded phrases verbatim on the notice, not just its presence.
- **[Date-only provenance looks like lost precision]** → The `<time>` element
  carries the full `scanTime`, the detail page still renders it, and the
  gallery gains a legible ordering cue.
- **[A future view combines notice and marker incorrectly]** → The exports
  are named for their multiplicity role, and the shared test file holds the
  rule for all three gallery cases.

## Migration Plan

Copy, component, and test changes only; no data or schema migration. Deploy
with the next site build. Rollback is reverting the component, gallery, and
test edits plus this change's spec delta; committed envelopes and routes are
untouched. Static export, boundary checks, and the first-load JS budget are
unaffected (the gallery's DOM shrinks).
