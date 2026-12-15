# Scanner comparison (task 8.3)

PQC Grade was compared against **semgrep 1.189.0** (open source, LGPL 2.1)
on three small, public, cryptography-heavy repositories.
The purpose is to surface disagreements — detections one tool makes that the
other misses — and triage each into a **fix** or a **documented limit**.

- Date: 2026-12-15
- pqcgrade: 0.1.0, `nist` profile, static scan, no network.
- semgrep: 1.189.0 (installed in a local venv, metrics off), registry rule
  packs `p/python`, `p/javascript` + `p/typescript`, `p/golang`.

## Repositories

| Repo | Commit | Language | What it is |
| --- | --- | --- | --- |
| `jpadilla/pyjwt` | `0d231bf` (2026-11-26) | Python | JWT library (HS/RS/ES/PS/EdDSA) |
| `auth0/node-jsonwebtoken` | `b924272` (2026-06-25) | JavaScript | JWT library |
| `golang-jwt/jwt` | `fbcecfe` (2026-12-04) | Go | JWT library incl. ML-DSA support |

All three are shallow clones taken on 2026-12-15. They are libraries, so
they implement the full algorithm surface rather than misusing one
algorithm — a useful stress case for inventory completeness.

## Results

| Repo | pqcgrade verdict | pqcgrade findings (red/yellow) | semgrep findings |
| --- | --- | --- | --- |
| pyjwt | not-started | 139 (5 red / 46 yellow) | 0 |
| node-jsonwebtoken | not-started | 94 (2 red / 31 yellow) | 0 |
| golang-jwt/jwt | migration-owed → **in-transition** (after fix, see D1) | 43 → 55 (0 red / 3 yellow) | 2 (`jwt-go-none-algorithm`) |

The two tools answer different questions: semgrep's packs flag known-bad
*vulnerability patterns*; PQC Grade inventories *what cryptography is used*
and grades its post-quantum readiness. Most raw divergences below follow
from that, but one was a genuine detection gap and is fixed.

## Disagreements and triage

### D1 — ML-DSA via Go 1.27 `crypto/mldsa` (golang-jwt/jwt): **fixed**

`golang-jwt/jwt` implements ML-DSA-44/65/87 signing (`mldsa.go`, via the Go
1.27 standard library `crypto/mldsa`). PQC Grade's Go rules — ported from
the upstream rule pack — only covered ML-KEM (`crypto/mlkem`, hybrid TLS
groups, circl imports), so the ML-DSA use was missed entirely: a false
negative against the inventory spec. Semgrep did not flag it either (it is
not a vulnerability), so this was found by cross-checking the repository
source against PQC Grade's output, not by the comparison scanner.

**Fix applied:**

- `data/rules/go.json`: `go-pqc` now captures `crypto/mldsa`, exported
  `mldsa.`/`mlkem.` calls, and `"ML-DSA-<n>"` / `"ML-KEM-<n>"` literals;
  `go-primitive` covers `mldsa.` calls. Rule data version bumped to
  `pqcgrade-rules-2` (extension noted in `data/rules/engine.json`).
- Fixture: `test/fixtures/crypto/go/positive/internal/sign/mldsa.go`.
- Regression test: `extract-engine.test.ts` ("Go crypto/mldsa ML-DSA use is
  detected with FIPS class and parameter sets").

**Verified:** re-scanning golang-jwt/jwt now inventories ML-DSA with
parameter sets ML-DSA-44/65/87 (all `stdClass: fips`, FIPS 204), and the
verdict moves from `migration-owed` to `in-transition` — PQC present,
classical (RSA/ECDSA/Ed25519) remains. The fixture gate still passes
(classical count unchanged; negative fixture clean). Full suite: 270 tests
green.

### D2 — JWT `none` algorithm (semgrep only): **documented limit**

Semgrep flags `jwt-go-none-algorithm` at `cmd/jwt/main.go:138,202` (the
demo CLI accepts `alg: none` tokens). PQC Grade does not flag it: `none`
is the absence of a signature, outside the algorithm vocabulary, and
algorithm-confusion/`none`-acceptance is a vulnerability class, not a PQC
readiness question.

**Triage:** documented in the README ("What it does not measure": PQC Grade
does not audit vulnerability classes such as JWT algorithm confusion or
`none`-algorithm acceptance). No rule change: adding vulnerability classes
would blur the tool's single question.

### D3 — Inventory vs vulnerability semantics (pyjwt, node-jsonwebtoken): **documented**

PQC Grade reports 139 and 94 findings on the two JWT libraries; semgrep
reports 0. PQC Grade's findings are mostly inventory and agility signals
(`inv-hmac`, `jwt-asym-alg`, `p256`, key material) — records that an
algorithm is used, not claims that it is misused. Semgrep's 0 is expected:
these are maintained libraries without the known-bad patterns its packs
match (weak RNG, ECB mode, hardcoded secrets, …).

**Triage:** documented. The actionable output of PQC Grade on these repos is
the verdict (`not-started`: classical cryptography only, no PQC), which both
tools' users can act on; the finding lists are inventory, graded by path
class and basis, never "vulnerabilities".

### D4 — Key material and test paths: **intended behavior, documented**

- pyjwt: 5 red findings — RSA-1024 keys in `tests/` (`test_algorithms.py`,
  `testkey_pkcs1.pub.pem`). node-jsonwebtoken: 2 red — DSA keys in
  `test/*.pem`. golang-jwt: 3 yellow — P-256 keys in test/example PEMs.
- Semgrep does not scan `.pem` files (not code) and **skips `tests/`
  directories by default** (it scanned 13 of pyjwt's 26 Python files; the
  skipped 13 are the test suite).

**Triage:** intended. Key-material files are an inventory surface in PQC
Grade; severity reflects the algorithm's weakness (RSA-1024, DSA are red
anywhere), while the path class (`test`) discounts exposure in grading —
test-path findings do not lower the strength grade. Semgrep's test-path
exclusion is its own documented behavior; the divergence is recorded here
so users comparing outputs understand it.

### D5 — Surface coverage: **documented**

PQC Grade scans configuration (nginx/apache/ssh), IaC (Terraform/CloudFormation/Bicep),
key material (PEM/DER), and CBOM files; semgrep's language packs scan only
source code. Config and key-material findings have no semgrep counterpart
in this comparison. Recorded as a surface difference, not a disagreement.

## Reproducing

```sh
# pqcgrade (from the repo root)
npm run build
PATH="$PWD/.bin:$PATH" pqcgrade scan <repo> --profile nist --out-dir out/<repo>

# semgrep (local venv; sandbox-friendly paths)
XDG_CONFIG_HOME=$PWD/.scanner-compare/config \
SEMGREP_LOG_FILE=$PWD/.scanner-compare/semgrep.log \
.scanner-compare/venv/bin/semgrep scan --config p/golang --metrics=off --json <repo>
```

The comparison venv and cloned repositories live outside the committed tree
(`.scanner-compare/`, `/tmp/pqcgrade-compare/`); neither is part of the
package (`npm pack` excludes them, and `.scanner-compare/` is not in
`files`).