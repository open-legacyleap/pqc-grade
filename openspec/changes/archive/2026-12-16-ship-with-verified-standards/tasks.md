# Tasks

## 1. Verify the pin and its citations

- [x] 1.1 Read the primary document (`PP-26-3194`, October 2026 Ver. 2.2) and rewrite the `cnsa-2-0` entry in `apps/cli/data/standards/editions.json`: `verification: "verified"`, `retrieved: "2026-12-16"`, the document URL in place of the bare host, and a note that states the retrieval route and which sections were read. Verify with `npm run build -w pqcgrade && node apps/cli/scripts/verify-standards.mjs` exiting 0.
- [x] 1.2 Remove the "secondary-sourced; primary not verified" qualifier from the five citations that carry it (`status-cnsa2.json` `profileCitation` and four `strength-rules.json` citations). Verify `grep -rn "secondary-sourced" apps/cli/data/standards` returns nothing and `npm test -w pqcgrade` passes the citation tests.
- [x] 1.3 Make `url` a required pin field in the type and in `standardsProblems`, and plant a URL-less pin in a test to prove it is rejected. Verify the new assertion fails before the loader change and `node --test apps/cli/dist-test/test/standards-data.test.js` passes after `npm run build:test -w pqcgrade`.
- [x] 1.4 Settle the three suspect notes the document answers (SLH-DSA exclusion, SHA-256 in a KDF, SHA-256 in signature contexts) and keep the P-256 caveat; record the same outcome in `apps/cli/docs/verification.md`. Verify `grep -c "Known suspect" apps/cli/data/standards/strength-rules.json` equals 1 and `npm test -w pqcgrade` passes.

## 2. State the source editions in every report format

- [x] 2.1 Complete `profileSourceCitation` and render a sources section at the end of the Markdown and HTML reports, listing each pinned edition with its edition and verification state. Verify with render tests asserting the section and a pinned edition's verification state appear in both formats.
- [x] 2.2 Regenerate `apps/cli/test/golden/report.md` and `report.html` and read the diff to confirm only the sources section changed. Verify `npm test -w pqcgrade` passes the golden tests.
- [x] 2.3 Document the sources section wherever report output is described (`apps/cli/README.md` or `apps/cli/docs/`), keeping `docs/grading.md` examples consistent. Verify `npm test -w pqcgrade` passes `grading-doc.test.ts`.

## 3. Re-seal the samples and correct the site copy

- [x] 3.1 Label the pinned-edition list on the sample detail route as the standards state at scan time. Verify the sample page test asserts the label and still asserts the raw target path is never rendered.
- [x] 3.2 Re-seal the fifteen envelopes under `apps/site/samples/` at their recorded commits, then diff each against the committed version and confirm verdict, grades, findings and coverage are unchanged while `scanTime`, `target` and the standards fields moved. Verify `npm run build -w site` succeeds and `npm test -w site` passes.
- [x] 3.3 Regenerate the root example outputs under `samples/nist/` and `samples/cnsa2/` from the e2e fixture. Verify `grep -rn "/Users/" samples` returns nothing and the reports state the verified pin.
- [x] 3.4 Update the standards route disclosure copy and the method route wording so they describe the current verification state rather than a fixed unverified pin. Verify `npm test -w site` passes the standards and method route tests.

## 4. Invert the tests that documented the old state

- [x] 4.1 Replace the "real data currently blocks on the CNSA 2.0 pin" assertion in `apps/cli/test/standards-data.test.ts` with one that asserts the real data has no unverified pin and still exercises the planted-unverified case. Verify `node --test apps/cli/dist-test/test/standards-data.test.js` passes.
- [x] 4.2 Replace the `unverified.length > 0` assertion in `apps/site/lib/reference.test.ts` and the standards page test's unverified-disclosure expectation with assertions that hold for current data while still covering a planted unverified pin. Verify `npm test -w site` passes.
- [x] 4.3 Update `apps/cli/docs/verification.md`: the NOT VERIFIED row, the gate description, and the "task 2.3 stays open" line. Verify the document no longer claims an unverified pin and matches the committed data.

## 5. Integration

- [x] 5.1 Run the full release gate (`node apps/cli/scripts/release-gate.mjs`) and confirm every check passes, including the standards check that previously blocked.
- [x] 5.2 Run `npm test`, `npm run build`, `npm run check:site-boundary`, and `npm run check:bundle -w site`; confirm the built site shows no `unverified` label on any route and no sample page disagrees with the standards route.

## Workflow follow-up

- Archive the change once the release gate and site checks pass, so `crypto-standards-data`, `readiness-reports` and `web-site` pick up the deltas.
- Cut the release plumbing work (site base path, Pages enablement, publish workflow) as its own change; it is not part of this one.
