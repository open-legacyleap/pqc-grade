# Tasks

## 1. Sealing workflow

- [x] 1.1 Update `apps/site/scripts/seal-sample.mjs` to require an explicit target path and sample name (remove the bundled-fixture default) and accept an optional `nist`/`cnsa2` profile argument passed to the CLI; verify no-argument invocation fails with usage guidance and a `--profile cnsa2` seal writes a schema-valid envelope
- [x] 1.2 Update comments/examples in `apps/site/scripts/seal-sample.mjs` and `apps/site/scripts/samples-lib.mjs` that reference `bundled-fixtures`; verify no fixture-default reference remains in the sealing workflow

## 2. Real-repository sample set

- [x] 2.1 Seal and add language/verdict samples with provenance sidecars: `auth0-node-jsonwebtoken` (`cnsa2`), `golang-jwt-jwt`, `panva-jose`, `rustls-rustls`, `azuread-msal-dotnet`, `wultra-powerauth-crypto`, `filipposottile-mlkem768`, `pallets-werkzeug`, `psf-requests`, `firebase-php-jwt`; verify each envelope validates against `apps/cli/schemas/result.schema.json` and each sidecar names repository, commit, URL, and display label
- [x] 2.2 Seal and add surface-breadth samples with provenance sidecars: `h5bp-server-configs-nginx`, `cloudposse-bastion`, `terraform-aws-modules-kms`, `sbom-tool-sbom-tools`; verify each envelope validates and the set includes `quantum-safe`, `migration-owed`, `cbomPresent: true`, and `insufficient-data`
- [x] 2.3 Remove `apps/site/samples/bundled-fixtures.json` and `bundled-fixtures.meta.json`, keep `jpadilla-pyjwt`, and regenerate the manifest with `npm run prebuild -w site`; verify the manifest contains 15 real samples, no `bundled-fixtures` slug, and every entry has sidecar provenance and expected commit

## 3. Illustrative copy de-duplication

- [x] 3.1 Update the gallery route copy and metadata to `Sample reports` (remove "Illustrative" from H1, intro wording, and title) while keeping the per-row stamp; update gallery tests to assert the stamp precedes each verdict and page chrome no longer repeats the qualifier; verify targeted vitest passes
- [x] 3.2 Update the home page teaser heading to `Sample report` and hero link copy to `See sample reports` while keeping the teaser stamp; update home tests to assert neutral chrome and stamp presence; verify targeted vitest passes
- [x] 3.3 Update sample detail metadata title to `<label> · sample report · PQC Grade` while keeping the existing detail stamp and eyebrow; update detail tests to assert the stamp is present and metadata/chrome use neutral wording; verify targeted vitest passes

## 4. Test retargeting

- [x] 4.1 Replace `getSample("bundled-fixtures")` in `apps/site/app/samples/[slug]/page.test.tsx` with real-sample assertions covering sealed values for every committed sample plus explicit libraries (`auth0-node-jsonwebtoken`/`wultra-powerauth-crypto`), suppressed matches (`psf-requests`), hybrid credits (`rustls-rustls`/`h5bp-server-configs-nginx`), CBOM presence (`sbom-tool-sbom-tools`), and skipped-file samples (`rustls-rustls`/`wultra-powerauth-crypto`); verify `npm test -w site` passes
- [x] 4.2 Retarget `apps/site/lib/samples.test.ts` and `apps/site/lib/samples-meta.test.ts` from the fixture slug to all committed samples, asserting every envelope loads and every sample has a valid sidecar with a stable display label; verify `npm test -w site` passes
- [x] 4.3 Add/retain route tests asserting every committed slug is pre-rendered, no absolute local path appears in gallery/detail output, and every sample row carries the illustrative label before its verdict; verify targeted vitest passes

## 5. Integration checks

- [x] 5.1 Run `npm run typecheck` and `npm test`; verify all CLI and site tests pass
- [x] 5.2 Run `npm run build`, `npm run check:bundle -w site`, `npm run check:export -w site`, and `npm run check:site-boundary`; verify static export succeeds within bundle budget, boundary holds, and heavy sample detail routes build within acceptable output size
- [x] 5.3 Run `npm run release-check`; verify brand grep and npm pack parity pass with the new samples committed

## Workflow follow-up

- Archive the change after review and implementation are complete.
- Verify the archived result.
