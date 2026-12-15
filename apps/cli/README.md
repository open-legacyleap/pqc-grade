# PQC Grade

Static, offline post-quantum readiness scanner. Point it at a repository and
it inventories the cryptography, states a readiness verdict with evidence, and
says plainly what was measured, what was estimated, and what was not scanned.

- **Static analysis only.** Target code is never executed, imported, built or
  installed. No network by default. Symlinks never leave the scan root.
- **No secrets in output.** Key material is reduced to algorithm and size;
  key bytes, certificate bodies, subject names and literal IVs never appear.
- **Zero runtime dependencies.** Node 20+. Apache-2.0.

## What it measures

One scan produces three indicators and one verdict:

- **Quantum exposure — quantum-vulnerable asymmetric crypto.** RSA, ECDSA,
  ECDH, DH, DSA, Ed25519, X25519, Ed448, X448 and EC on core and non-core
  paths, plus PQC and hybrid use. Exposure grade 0–3.
- **Primitive strength — weak and legacy primitives.** Red: MD5/SHA-1 in a
  security context, DES, 3DES, RC4, ECB, RSA below 2048 bits, static IVs.
  Yellow (CNSA 2.0 profile): AES-128, SHA-256 in signatures or KDFs, P-256.
- **Crypto agility — PQC readiness and migration effort.** Call-site
  centralization, configuration-selected algorithms, library PQC paths, CBOM
  presence.
- **Verdict.** `quantum-safe`, `in-transition`, `migration-owed`,
  `not-started`, plus the unranked `no-crypto-in-source` and
  `insufficient-data`. Under the NIST profile the verdict uses exposure and
  agility; under CNSA 2.0 it also uses the strength grade.

Outputs: JSON, Markdown and HTML reports, a CycloneDX 1.6 CBOM, and a badge
SVG — each carrying coverage and basis statements.

## What it does not measure

Runtime TLS negotiation, HSM- or CDN-terminated crypto, compiled binaries,
transitive dependency code, browser and client-side crypto, database and
message-queue stored data, and container/cloud provider configuration are
**not examined** and are disclosed on every run. Source languages without
rules (C, C++, Swift, Ruby, PHP, …) are detected by extension and reported as
uncovered, never silently ignored. An empty inventory is not evidence that no
cryptography is used — "no crypto" is worded as "none found in scanned
source". PQC Grade also does not audit vulnerability classes such as JWT
algorithm confusion or `none`-algorithm acceptance: it inventories the
algorithms in use and grades their post-quantum readiness, not their
implementation security. See [docs/comparison.md](docs/comparison.md) for a
measured comparison against another open-source scanner.

## Install and run

Requires Node 20 or later.

```sh
npm install -g pqcgrade

# Scan a repository: verdict summary on stdout, JSON report in the output dir.
pqcgrade scan ./your-repo --out-dir ./pqcgrade-out

# All report formats, the CBOM and a badge:
pqcgrade scan ./your-repo \
  --out-dir ./pqcgrade-out \
  --md ./pqcgrade-out/report.md \
  --html ./pqcgrade-out/report.html \
  --cbom ./pqcgrade-out/cbom.json \
  --badge ./pqcgrade-out/badge.svg

# CNSA 2.0 profile with the optional estimated score:
pqcgrade scan ./your-repo --profile cnsa2 --score
```

The bundled fixture corpus makes the examples runnable anywhere:

```sh
pqcgrade scan test/fixtures/scan-target --out-dir /tmp/pqcgrade-demo
pqcgrade scan test/fixtures/scan-target --out-dir /tmp/pqcgrade-demo --quiet
```

## Profiles

- **`nist`** (default): the verdict depends on exposure and agility.
  Standards: NIST IR 8547, FIPS 203/204/205, SP 800-208.
- **`cnsa2`**: the verdict also depends on the strength grade, and a
  PQC use counts as standard only with a visible Category 5 parameter set
  (ML-KEM-1024, ML-DSA-87, or 256-bit LMS/XMSS).

## Exit codes and CI

`0` completed with no tripped gate · `1` a gate tripped · `2` usage error or
invalid input · `3` internal failure. A scan whose verdict is
`insufficient-data` exits `0` unless `--strict` is set. Outputs are written
even when a gate trips.

```yaml
# GitHub Actions snippet
- name: PQC readiness gate
  run: |
    npx pqcgrade scan . \
      --out-dir pqcgrade-out \
      --md pqcgrade-out/report.md \
      --min-verdict in-transition \
      --fail-on red
- name: Upload report
  if: always()
  uses: actions/upload-artifact@v4
  with:
    name: pqcgrade-report
    path: pqcgrade-out/
```

## Coverage caveats

- Every finding carries its **basis**: `measured` (parsed structures) or
  `estimated` (pattern matches). Call-site findings are estimated.
- Path classes (`core`, `non-core`, `test`, `fixture`, `vendored`, `example`)
  are a naming heuristic — always estimated. Test/fixture/vendored/example
  findings are reported but never drive a verdict worse than the best
  non-discounted outcome.
- `quantum-safe` is a high bar: exposure 3, every PQC use standard under the
  profile, no strength gap, and no coverage gaps. Anything less is
  `in-transition` with a stated reason. Confidence never exceeds `medium`.
- The library PQC snapshot is vendored and refreshed only by
  `pqcgrade snapshot refresh` (the only network command; it announces network
  use first). A library absent from the snapshot resolves to `unknown`, never
  `ready`. A snapshot older than 180 days is reported stale.

## Documentation

- [docs/grading.md](docs/grading.md) — grading rules and profile semantics.
- [docs/outputs.md](docs/outputs.md) — report and CBOM contents.
- [docs/verification.md](docs/verification.md) — how the standards data is verified.
- [docs/comparison.md](docs/comparison.md) — measured comparison against another open-source scanner.

## Licensing and attribution

Apache-2.0 (see [LICENSE](LICENSE)). Some components are derived from the
upstream reference project; [NOTICE](NOTICE) credits it factually and
[THIRD_PARTY.md](THIRD_PARTY.md) is the file-level ledger with SPDX
identifiers and modification statements. PQC Grade is not affiliated with or
endorsed by the upstream project.