# Tasks

## 1. Shared label primitives

- [x] 1.1 In `apps/site/components/illustrative-stamp.tsx`, add `IllustrativeNotice` (the invariant sentence in a `Callout`, `data-testid="illustrative-notice"`) and `IllustrativeMarker` (compact eyebrow label, `data-testid="illustrative-marker"`), keeping `IllustrativeStamp` for single-sample views, and update the file's header comment to state the multiplicity rule. Verify `npm run typecheck` passes.
- [x] 1.2 Refactor `IllustrativeStamp` to render through `Callout` (title `Illustrative sample.`) while keeping its `data-testid="illustrative-stamp"`, its `illustrative-stamp` class, and the three guarded phrases. Verify `npm test -w site -- app/page.test.tsx 'app/samples/[slug]/page.test.tsx' components/explore-scan.test.tsx` still passes unchanged.

## 2. Gallery label and provenance

- [x] 2.1 In `apps/site/app/samples/page.tsx`, render `IllustrativeNotice` once between the `.max-w-prose` intro and the `<ul>` grid, replace each row's `IllustrativeStamp` with `IllustrativeMarker`, and append `sealed <time dateTime={scanTime}>{scanTime.slice(0, 10)}</time>` to both provenance-line branches. Verify `npm run typecheck` passes and the built markup shows one notice and one marker per row.
- [x] 2.2 Update `apps/site/app/samples/page.test.tsx` and the gallery case in `apps/site/lib/illustrative.test.tsx` to the new contract: exactly one `illustrative-notice` per view, the notice outside `.max-w-prose`, one `illustrative-marker` per `li.sample-row`, the marker preceding `[data-testid="sample-verdict"]` in document order, the intro still free of `/illustrative/i`, and the sealed date rendered per row. Verify `npm test -w site -- app/samples/page.test.tsx lib/illustrative.test.tsx` passes.

## 3. Integration checks

- [x] 3.1 Run the full site suite and confirm no other view regressed: `npm test -w site`.
- [x] 3.2 Build the site, then run the static-export checks: `npm run build -w site`, `npm run check:bundle -w site`, `npm run check:export -w site`.
- [x] 3.3 Confirm the served-graph boundary is unchanged: `npm run check:site-boundary`.
