# PQC Grade — repository

This repository holds PQC Grade, a static, offline post-quantum readiness
scanner, and its public website. It is an npm workspaces monorepo:

```
apps/cli    the published `pqcgrade` package (zero runtime dependencies)
apps/site   the public website (static export, no server runtime)
scripts/    repository-level checks (brand check, tarball parity)
samples/    committed example scan outputs
openspec/   planning artifacts (OpenSpec)
```

The product documentation — what it measures, what it does not, install and
run instructions, profiles, reports, and the CBOM — lives in
[apps/cli/README.md](apps/cli/README.md) and
[apps/cli/docs/](apps/cli/docs/). That README is what ships to npm.

## Development

Requires Node 20 or later.

```sh
npm install              # installs all workspaces
npm test                 # runs every workspace's tests
npm run build            # builds every workspace
npm run typecheck        # typechecks every workspace
npm run release-check    # brand check + published-package tarball parity
```

Workspace-scoped equivalents (replace `pqcgrade` with `site` once the site
workspace exists):

```sh
npm test -w pqcgrade
npm run build -w pqcgrade
```

## Website (apps/site)

The public website is a Next.js App Router app statically exported (no
server runtime) and styled with Tailwind CSS and the in-repo PQC Grade
design tokens. It carries committed documents and sealed sample reports
only — there is no live scan surface.

```sh
npm run build -w site          # static export to apps/site/out (+ assertions)
npm test -w site               # site tests (vitest)
npm run check:site-boundary    # served graph must not reach CLI code or fs
npm run check:bundle -w site   # first-load JS budget
npm run seal -w site           # seal a new sample envelope (commit the result)
```

Deployment is GitHub Pages through the Pages workflow (`.github/workflows/
pages.yml`): builds on pull requests, deploys only from `main`, live at
<https://open-legacyleap.github.io/pqc-grade/>. The single deployment value
is `SITE_BASE` in `apps/site/lib/base-path.ts`; every link, asset and
canonical URL derives from it, and `assert-export.mjs` fails the build if
anything escapes that prefix.

## Publishing

Releases publish from CI, not from a laptop. Create a GitHub release whose
tag is `v` plus the version in `apps/cli/package.json`; the `publish`
workflow runs the full release gate, builds `dist/`, and publishes
`pqcgrade` with provenance. The workflow refuses a release whose tag and
package version disagree, and it no-ops if that version is already on the
registry, so a re-run is always safe.

Authentication is trusted publishing (OIDC). npm trusts exactly
`.github/workflows/publish.yml` in this repository, so no npm token is
stored anywhere. 0.1.0 was the exception: npm only binds a trusted
publisher to a package that already exists, so that one release used a
temporary granular token, deleted immediately afterwards. To inspect or
repair the binding:

```sh
npm trust list pqcgrade
```

The workflow publishes `apps/cli` as a workspace so npm packs only the
package directory. `npm run release-check` guards the package contract before
publishing: the tarball must contain only `dist/`, `data/`, `LICENSE`,
`NOTICE`, `README.md`, `THIRD_PARTY.md` (plus the implicit `package.json`),
the bin must point at `dist/cli.js`, and the package must have zero runtime
dependencies. The licence and attribution files are kept byte-identical
between the repository root and `apps/cli`; the check enforces that.

## Licence and attribution

Apache-2.0. See [LICENSE](LICENSE), [NOTICE](NOTICE), and the
[THIRD_PARTY.md](THIRD_PARTY.md) ledger for ported material. Destination
paths in the ledger are repository-relative.
