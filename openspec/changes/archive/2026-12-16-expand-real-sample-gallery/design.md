# Design

## Context

See `proposal.md — Why`. The site renders committed sealed envelopes through
`apps/site/scripts/build-samples-manifest.mjs` and `apps/site/lib/samples.ts`;
sample provenance sidecars are already supported and rendered. The current
sample set is `bundled-fixtures` (a synthetic fixture scan whose envelope
also records an absolute `/Users/...` target) plus `jpadilla-pyjwt` (a real
repository scan). Several site tests hard-code `getSample("bundled-fixtures")`
for libraries, suppressed matches, hybrid credits, and skip/coverage checks.

Constraints: served graph (`apps/site/{app,components,lib}`) must not reach CLI
code, `fs`, or `child_process`; envelopes must remain verbatim scanner output;
static export and first-load JS budget must continue to pass; no CLI, result
schema, rule, or scoring changes are in scope.

## Goals / Non-Goals

**Goals:**

- Replace the synthetic fixture sample with a real-repository-only gallery
  that exercises every verdict, both profiles, all supported source
  languages, and the scanner's main surfaces (source, key material, TLS
  config, SSH config, IaC, libraries, CBOM presence, suppressed matches,
  hybrid credits, skipped/unread coverage).
- Make provenance mandatory for every committed sample and keep absolute
  local paths out of committed envelopes where practical and always out of
  rendered output.
- Keep one compliant illustrative stamp per presented sample while removing
  duplicate "Illustrative" wording from page chrome and metadata.

**Non-Goals:**

- No scanner/CLI changes, no new sample schema fields, no result-schema
  changes, no sample index/database, and no dynamic/request-time scanning.
- No truncation or summarising of sealed findings to shrink heavy reports.
- No changes to rules, standards, scoring, or site reference routes.

## Decisions

1. **Curated real-repository sample set.** Commit the following sealed
   envelopes plus `.meta.json` sidecars (slug, repository, commit, URL,
   display label). Each is sealed from a fresh shallow clone of the exact
   commit with the shipped `pqcgrade 0.1.0` scanner in a temporary directory
   outside the repository (so the committed envelope's `target` does not
   contain an owner username).

   | Slug | Repository @ commit | Profile | Key coverage |
   | --- | --- | --- | --- |
   | `jpadilla-pyjwt` | `jpadilla/pyjwt@0d231bfe088fc9af9a102ad04533daa50cbb2ac5` | nist | existing Python sample; `not-started`; key material |
   | `auth0-node-jsonwebtoken` | `auth0/node-jsonwebtoken@b924272f29192e12926b5414546f7c5bfcc9579d` | **cnsa2** | JS; yellow findings + strength grade 1; node@12 upgrade-required; config evidence |
   | `golang-jwt-jwt` | `golang-jwt/jwt@fbcecfe98dc2c57aade2cf21eea0ff1e757ae201` | nist | Go; `in-transition`; ML-DSA; go-stdlib@1.21 upgrade-required |
   | `panva-jose` | `panva/jose@58bb92ae61193d83eb6cb7dc4a538b435d9eb822` | nist | TS; config-selected algorithms evidence |
   | `rustls-rustls` | `rustls/rustls@8f38b3d3af9c68af3edef58678f1d9086b597594` | nist | Rust; `in-transition`; 15 hybrid credits; ML-KEM/ML-DSA; red core findings; binary/size-cap skips |
   | `azuread-msal-dotnet` | `AzureAD/microsoft-authentication-library-for-dotnet@0aef499b94be4923b0a1253f39bc98ac86248268` | nist | C#; `in-transition`; ML-DSA; core red static IV; binary skips |
   | `wultra-powerauth-crypto` | `wultra/powerauth-crypto@efce0b65ba9a0ff7e6cad2b92ded6f7b411f63c0` | nist | Java; `in-transition`; core ML-KEM; unknown Maven crypto libs; size-cap skip |
   | `filipposottile-mlkem768` | `FiloSottile/mlkem768@2e7bebc7d88d185c7e886b447d036c810a458a01` | nist | Go; pure PQC; exposure 3; go-stdlib ready; X-Wing hybrids; withheld `quantum-safe` |
   | `h5bp-server-configs-nginx` | `h5bp/server-configs-nginx@5318c401154d489729f8de1befed410cbce1a6f7` | nist | nginx TLS configs; `quantum-safe`; X25519MLKEM768 + hybrid credits |
   | `psf-requests` | `psf/requests@76dfda3dbbe33933fa68700320ad889a3b97aa6a` | nist | Python; `no-crypto-in-source`; 3 context-suppressed matches (`usedforsecurity=False`) |
   | `cloudposse-bastion` | `cloudposse/bastion@8fc0edee849825715ea12da8104fddfb69902aec` | nist | SSH config; `migration-owed`; RSA host-key finding |
   | `terraform-aws-modules-kms` | `terraform-aws-modules/terraform-aws-kms@d25e459bd43d8d0bdff7c250ba6b237a12be7381` | nist | Terraform IaC; `migration-owed`; ECDSA + P-256 inventory |
   | `firebase-php-jwt` | `firebase/php-jwt@80013d089d8de1b69c8cf4b495d44c11738d8ef3` | nist | PHP uncovered; `insufficient-data` |
   | `pallets-werkzeug` | `pallets/werkzeug@0f43c6ebd426039e4b99ec22535c2c8a2ec2f69f` | nist | Python source; `migration-owed`; red test findings; non-core RSA |
   | `sbom-tool-sbom-tools` | `sbom-tool/sbom-tools@21a578d66518f56698589d5ec98b38e553e22f55` | nist | Rust; `in-transition` (`coverage-gap`); 40 CBOM files (`cbomPresent: true`); 801 findings |

   *Alternatives:* keeping the fixture sample (rejected by user: real
   examples only); skipping `sbom-tools` to reduce build output (rejected:
   only real candidate found for CBOM presence); adding heavy duplicates
   (`smallstep/certificates`, `nimbus-jose-jwt`, `noble-post-quantum`)
   rejected because their features are already covered.

2. **Mandatory provenance sidecars.** Every envelope gets a sidecar with
   `displayLabel`, `repository`, `commit`, and `url`. Envelopes stay
   untouched scanner output; the sidecar is the only place repo metadata
   lives. Slug is derived from the filename and must match
   `^[a-z0-9-]+$`.

3. **Sealing script requires explicit inputs and accepts a profile.** Change
   `apps/site/scripts/seal-sample.mjs` to require `targetPath` and `name`
   (no fixture default) and accept an optional profile (for the `cnsa2`
   sample). It still builds the CLI if missing, validates the result against
   `apps/cli/schemas/result.schema.json`, writes
   `apps/site/samples/<name>.json`, and leaves manifest regeneration to the
   prebuild. *Alternative:* manually invoke the CLI for the `cnsa2` sample
   (rejected: workflow should produce every committed envelope consistently).

4. **Copy de-duplication keeps one compliant stamp.** Keep
   `IllustrativeStamp` exactly responsible for the required statement
   ("Illustrative sample. Sealed from a real scan of … It is not a verdict on
   the project and not a customer scan.") on each gallery row, detail page,
   and home teaser, before any verdict/score. Remove the qualifier from page
   chrome:
   - Gallery: metadata title `Sample reports — PQC Grade`, H1
     `Sample reports`, intro without "Each is labelled illustrative";
     keep the neutral eyebrow.
   - Home: teaser heading `Sample report`; hero link text
     `See sample reports`; stamp carries the disclaimer.
   - Detail: metadata title `<label> · sample report · PQC Grade`; keep the
     existing `Sample report` eyebrow and the stamp.
   Tests that assert "illustrative" link copy/headings are updated to assert
   the stamp remains present and precedes verdicts while chrome stays
   neutral.

5. **Retarget fixture-dependent tests and remove defaults.** Delete
   `apps/site/samples/bundled-fixtures.{json,meta.json}` and its default in
   `seal-sample.mjs`. Re-point detail tests away from hard-coded
   `getSample("bundled-fixtures")`: assert sealed values for every committed
   sample, and explicitly assert full sections using real samples that carry
   them (`psf-requests` suppressed matches, `auth0-node-jsonwebtoken` /
   `wultra-powerauth-crypto` libraries, `rustls-rustls` /
   `h5bp-server-configs-nginx` hybrid credits, `sbom-tool-sbom-tools` CBOM
   presence, `rustls-rustls`/`wultra-powerauth-crypto` skips). Metadata tests
   switch from the fixture sidecar to real sidecars; envelope-loading tests
   validate all committed real samples.

6. **Static/offline boundary and brand constraints stay intact.** Envelopes
   are committed JSON; no build step runs the scanner or adds network
   access; the served graph continues to read only generated data. No
   reference-product name appears in new copy, comments, or tests; all
   scanned repositories have permissive licenses and only scanner output is
   committed.

## Risks / Trade-offs

- **[Heavy sample pages]** `sbom-tool-sbom-tools` (563K, 801 findings) and
  `rustls-rustls` (372K, 522 findings) produce large detail pages and build
  output. Mitigation: verify `npm run build`, `check:bundle`, `check:export`
  and inspect export size; keep full sealed reports (no truncation) and drop
  `sbom-tools` only if export/build fails or size is unacceptable.
- **[Fixture-dependent tests]** Removing `bundled-fixtures` breaks tests that
  index `libraries[0]` or expect suppressed/hybrid entries from one sample.
  Mitigation: retarget them per decision 5 and assert every committed sample
  renders its own sealed sections, including empty sections.
- **[Envelope target paths]** Sealed envelopes include the local scan target.
  Mitigation: clone into a temporary directory without a username and rely on
  mandatory sidecar labels; tests assert raw absolute paths never render.
- **[Maven/language quirks in candidates]** `jwtk/jjwt` unresolved Maven
  placeholders and `jwt-dotnet/jwt` misleading verdict are excluded; if added
  later they need triage first. Mitigation: keep them out of this set.
- **[Profile drift]** The `cnsa2` sample relies on the CLI profile option at
  seal time. Mitigation: pass profile explicitly through `seal-sample.mjs`
  and record it in the sealed envelope; tests assert profile renders.

## Migration Plan

Additive sample envelopes/sidecars and copy/test changes; delete the
synthetic fixture envelope and sidecar. Regenerate the manifest via prebuild.
Rollback: remove the new sample files, restore the fixture envelope/sidecar
and its default in `seal-sample.mjs`, and revert the copy/test edits. No data
migration or schema change.
