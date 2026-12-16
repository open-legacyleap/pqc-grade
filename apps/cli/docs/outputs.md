# Report and CBOM contents

One scan produces one result; the report formats render the findings the
selected profile raises, and the CBOM renders the complete detection record
(see below). This document describes what each output contains and shows
commands you can run as written (they scan this repository's fixture corpus).

Run the commands below from the repository root with the `pqcgrade` binary on
your PATH (after `npm install -g pqcgrade`, or via `npx pqcgrade` from a
checkout). The examples use the bundled fixture corpus so they work anywhere.

## The scan result (JSON)

`pqcgrade scan <path>` always writes a JSON report to the output directory
(`--out-dir`, default `pqcgrade-out/report.json`). The JSON is the machine-
readable form of the result and validates against `schemas/result.schema.json`.
It is byte-identical for identical input and options (the scan time is part of
the result and can be pinned in tests).

The JSON carries, in order:

- `tool`, `scanTime`, `target`, `profile` — what was scanned, when, under which profile.
- `standards` — the standards data version, the pinned source editions, and the
  PQC snapshot version/date with its staleness flag.
- `coverage` — files scanned out of candidates, skipped files with reasons,
  scope limitation, detected and uncovered languages, and the not-examined
  surfaces (always present, never result-dependent).
- `findings` — deterministically ordered (severity, path class, file, line,
  rule). Each finding carries algorithm, use, family, file, line, path class,
  basis (measured vs estimated), severity/weakness where applicable, and its
  standards citation. Key-material findings carry algorithm and size only —
  never key bytes, certificate bodies, subject names or serial numbers.
  Under the NIST profile the CNSA 2.0-only Yellow classes (AES-128, SHA-256
  in signatures or KDF, P-256) are not raised as findings; those algorithms
  appear in the inventory only (pqc-readiness-verdict spec, Strength).
- `suppressed` — the suppressed total and each match with its reason.
- `hybridCredits` — every hybrid exemption, as an estimated credit.
- `inventory` — one entry per algorithm (and per parameter set for PQC) with
  counts by use and path class, standard class, and the status string plus
  citation under the selected profile. An algorithm without a status row says
  so explicitly.
- `libraries` — detected crypto libraries with resolved versions and PQC paths.
- `agility` — call-site files, config-selected algorithms, library PQC paths,
  CBOM presence.
- `grades` — `exposure` (0–3 or null), `strength` (Red/Yellow summary plus a
  grade under CNSA 2.0), and `agility` (0–3 or null).
- `verdict` — the verdict, whether it is ranked, the withholding reason, the
  confidence (low/medium only) and the basis (measured/estimated).
- `score` — only when requested and the verdict is ranked; always labelled
  estimated, with the cap fields when the exposure-zero cap applied.
- `baseline` — only when a previous result was compared: added, removed and
  changed findings and any verdict change.

```sh
# Default scan: the verdict and coverage summary print to stdout and the
# JSON report is written to the output directory.
pqcgrade scan test/fixtures/scan-target --out-dir /tmp/pqcgrade-demo

# JSON to stdout (machine-readable; diagnostics go to stderr).
pqcgrade scan test/fixtures/scan-target --out-dir /tmp/pqcgrade-demo --json-stdout > result.json

# Quiet mode: only the verdict line.
pqcgrade scan test/fixtures/scan-target --out-dir /tmp/pqcgrade-demo --quiet
```

## Markdown and HTML reports

Both render the same content in the specified order:

1. **Verdict** with profile and reason; the score, when requested, appears
   here and is labelled estimated.
2. **Coverage** and not-examined surfaces.
3. **Inventory** with per-algorithm status and citation.
4. **Findings**, ordered Red, then Yellow, then quantum-vulnerable, then PQC,
   each showing file, line, rule id, path class, basis and citation. Suppressed
   matches and hybrid credits follow.
5. **Agility** details.
6. **Measured and estimated** — which results are measured (parsed structures)
   and which are estimated (pattern matches); the verdict, grades and agility
   are marked estimated unless derived solely from measured facts.
7. **Standards sources** — the pinned standards editions the report relies on,
   each with its edition, verification state, and retrieval date, plus the
   standards data version. This is the same provenance the JSON report carries
   in `standards.editions`.

When the inventory is empty, both say so is not evidence that no cryptography
is used, and the not-examined surfaces are listed on every run.

```sh
pqcgrade scan test/fixtures/scan-target \
  --out-dir /tmp/pqcgrade-demo \
  --md /tmp/pqcgrade-demo/report.md \
  --html /tmp/pqcgrade-demo/report.html
```

## CycloneDX 1.6 CBOM

`--cbom <path>` writes a CycloneDX 1.6 JSON bill of materials. It validates
offline against the schema bundled in `data/schemas/bom-1.6.schema.json` (plus
its vendored spdx/jsf references). The document:

- identifies the tool as `pqcgrade` and uses the `pqcgrade:` property namespace;
- records one `cryptographic-asset` component per distinct algorithm,
  parameter set and use, with the primitive derived from use; parameter sets
  and curves appear only when visible in source;
- lists every occurrence of an asset with file and line, sorted, with the path
  class in additional context — no occurrence is dropped for length;
- is profile-independent: it documents the complete detection record, so the
  CNSA 2.0-only Yellow classes that the NIST profile does not raise still
  appear as assets and occurrences (a bill of materials states what is in the
  code, not what a profile grades);
- records committed keys and certificates as related-crypto-material or
  certificate assets carrying algorithm, size and file only;
- records TLS and SSH configurations as protocol assets referencing the
  algorithms they configure, with a hybrid group also referencing its
  classical half;
- records each detected crypto library as a library component with its package
  URL, resolved version where known, and its PQC path from the snapshot;
- is deterministic: the serial number is a UUIDv5 of the result content under
  the `pqcgrade` namespace, the timestamp is the scan time, and all lists are
  sorted;
- records in its metadata the rule data version, covered and uncovered
  languages, surfaces not examined, and whether the walk was truncated — a
  truncated walk states the inventory is a lower bound.

A CBOM produced by PQC Grade never counts as a CBOM present when a later scan
evaluates agility (self-exclusion); a third-party CBOM does count.

```sh
pqcgrade scan test/fixtures/scan-target \
  --out-dir /tmp/pqcgrade-demo \
  --cbom /tmp/pqcgrade-demo/cbom.json
```

## Badge

`--badge <path>` writes a self-contained SVG stating the verdict, the profile,
the scan month and coverage. The accessible text states the verdict, profile,
month and that coverage is limited to scanned source. The badge:

- refuses `insufficient-data` (and a missing result), printing the reason on
  stderr and writing nothing;
- never states `quantum-safe` unless the verdict is `quantum-safe`;
- uses no third-party name, logo or link.

A badge write failure prints the error and leaves the verdict and exit code
unchanged.

```sh
pqcgrade scan test/fixtures/scan-target \
  --out-dir /tmp/pqcgrade-demo \
  --badge /tmp/pqcgrade-demo/badge.svg
```

## Profiles, score and gates

```sh
# Evaluate under CNSA 2.0 with the optional estimated score.
pqcgrade scan test/fixtures/scan-target --out-dir /tmp/pqcgrade-demo --profile cnsa2 --score

# CI gate: fail when the verdict ranks below in-transition, or when an
# unsuppressed Red finding exists in a non-test path. Outputs are still
# written when a gate trips (exit code 1).
pqcgrade scan test/fixtures/scan-target --out-dir /tmp/pqcgrade-demo \
  --min-verdict in-transition --fail-on red

# Compare against a previous result.
pqcgrade scan test/fixtures/scan-target --out-dir /tmp/pqcgrade-demo \
  --baseline /tmp/pqcgrade-demo/report.json
```

Exit codes: `0` completed with no tripped gate, `1` a gate tripped, `2` a
usage error or invalid input, `3` an internal failure. A scan whose verdict is
`insufficient-data` exits `0` unless `--strict` is set.

## Snapshot refresh (the only network command)

```sh
# Announces network use before any request. Scans never refresh the snapshot.
pqcgrade snapshot refresh
```

The snapshot version and data date appear in every report; a snapshot older
than 180 days at scan time is reported as stale (the scan still works offline).