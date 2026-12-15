# Proposal

## Why

The sample gallery currently pairs one real repository scan (`jpadilla/pyjwt`)
with a synthetic bundled-fixture report, so the public examples do not
demonstrate the breadth of the shipped scanner across languages, surfaces,
profiles, and verdicts. At the same time, the illustrative disclaimer is
repeated in page headings, intros, and metadata as well as in every sample
stamp, diluting the label on the gallery and home pages.

## What Changes

- Remove the synthetic `bundled-fixtures` sample envelope and its sidecar.
  The sample set SHALL contain only real public-repository scans.
- Add 15 real-repository sealed samples, each with a provenance sidecar
  (display label, repository, commit, URL) produced by the shipped scanner:
  - language breadth: `jpadilla/pyjwt` (existing), `auth0/node-jsonwebtoken`
    (sealed with the `cnsa2` profile), `golang-jwt/jwt`, `panva/jose`,
    `rustls/rustls`, `AzureAD/microsoft-authentication-library-for-dotnet`,
    `wultra/powerauth-crypto`, `FiloSottile/mlkem768`, `pallets/werkzeug`,
    `psf/requests`, `firebase/php-jwt` (uncovered-language honesty)
  - surface breadth: `h5bp/server-configs-nginx` (TLS config, hybrid groups,
    `quantum-safe`), `cloudposse/bastion` (SSH config), `terraform-aws-modules/terraform-aws-kms`
    (IaC), `sbom-tool/sbom-tools` (committed CBOM presence, coverage gap)
  - verdict coverage across the set: `quantum-safe`, `in-transition`,
    `migration-owed`, `not-started`, `no-crypto-in-source`,
    `insufficient-data`; both `nist` and `cnsa2` profiles.
- Update the sample sealing workflow so target path and sample name are
  required arguments (no fixture default) and an optional profile can be
  selected, enabling the `cnsa2` sample to be sealed through the same path.
- De-duplicate illustrative copy: keep the required illustrative statement on
  every sample view (gallery row, detail page, home teaser) and before any
  verdict/score, but stop repeating "Illustrative" in page headings, eyebrows,
  home teaser heading, and metadata titles. Gallery copy becomes
  "Sample reports", the home teaser heading becomes "Sample report", and the
  detail title becomes `<repo> · sample report · PQC Grade`.
- Retarget tests that hard-code `bundled-fixtures` to real samples that carry
  the exercised sections (libraries, suppressed matches, hybrid credits,
  coverage skips), and keep manifest generation driven solely by committed
  envelopes/sidecars.
- No CLI behaviour, scanner rules, result schema, or scoring changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-site`: committed samples are real public-repository scans with
  mandatory provenance sidecars (no synthetic fixture sample), and the
  illustrative labeling is carried once per presented sample without
  repeating the qualifier in page chrome/metadata.

## Impact

- `apps/site/samples/**`: remove `bundled-fixtures.{json,meta.json}`; add
  sealed envelopes and `.meta.json` sidecars for the real repositories.
- `apps/site/scripts/seal-sample.mjs`: required target/name args and optional
  profile argument.
- `apps/site/scripts/samples-lib.mjs`, `apps/site/lib/generated/samples.ts`:
  regenerate manifest; no hand edits.
- `apps/site/app/**` and `apps/site/components/**`: gallery/home/detail copy
  de-duplication for illustrative labeling.
- `apps/site/app/samples/[slug]/page.test.tsx`, `apps/site/lib/samples.test.ts`,
  `apps/site/lib/samples-meta.test.ts`: retarget fixture-specific assertions
  to real samples; add copy/label coverage.
- `openspec/specs/web-site/spec.md` via this change's delta spec.
- No CLI source, result schema, or dependencies change; served site graph
  remains free of `fs`/`child_process` and CLI imports.
