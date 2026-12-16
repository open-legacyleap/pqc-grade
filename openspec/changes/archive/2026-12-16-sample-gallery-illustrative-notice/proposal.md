# Proposal

## Why

The sample gallery presents 15 committed samples as a card grid, and every
row carries the full illustrative statement in a bordered callout. About 85%
of each stamp's text is identical across all 15 rows, it restates a target
that the row heading names again two lines later, and it repeats an ISO
timestamp with milliseconds no reader needs. Fifteen identical callouts read
as fifteen competing alerts, so the disclosure is more likely to be skipped
than read — the repetition weakens the label it exists to protect.

## What Changes

- Hoist the invariant illustrative disclaimer to one dedicated notice per
  multi-sample view (the gallery), rendered outside page chrome so headings,
  eyebrows, intro copy, and titles stay neutral.
- Replace the full statement in each gallery row with a compact
  "Illustrative sample" marker placed before the row heading, and therefore
  before any verdict or score.
- Keep the full illustrative statement on single-sample views (sample detail
  route, home showcase panel), where there is nothing to repeat.
- Show the sealed scan date in each row's provenance line instead of an ISO
  timestamp inside the stamp; drop the scanner version from the row because
  it is constant across the committed sample set.
- Compose the existing `Callout` neutral notice primitive for the shared
  statement and the full stamp instead of hand-rolled stamp classes.
- Restate the `web-site` labeling rule by multiplicity: a view presenting one
  sample carries the statement with that sample; a view presenting more than
  one sample states the statement once for the view and marks each sample as
  illustrative before its score or verdict.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-site`: the illustrative labeling rule changes for multi-sample views —
  one statement per view plus a per-sample marker, instead of a full
  statement carried by every presented sample.

## Impact

- `apps/site/components/illustrative-stamp.tsx`: add the shared notice and
  the compact marker; back the full stamp with `Callout`.
- `apps/site/app/samples/page.tsx`: render the notice once, replace per-row
  stamps with markers, and show the sealed date in the provenance line.
- `apps/site/app/samples/page.test.tsx` and `apps/site/lib/illustrative.test.tsx`:
  assert the notice appears exactly once per view, every row carries a
  marker, and the marker precedes the verdict.
- `openspec/specs/web-site/spec.md` via this change's delta spec.
- Unchanged: the home showcase and sample detail route, committed envelopes
  and provenance sidecars, the CLI, and the build/export pipeline.
