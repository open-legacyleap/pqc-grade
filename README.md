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
pages.yml`): builds on pull requests, deploys only from `main`. One-time
repository setup: Settings → Pages → Build and deployment → Source:
**GitHub Actions**. The single deployment value is `SITE_BASE` in
`apps/site/lib/base-path.ts`; flip it and rebuild when hosting is decided.

## Publishing

The published package is `apps/cli`. Publish from that workspace so npm
packs only the package directory:

```sh
npm publish -w pqcgrade --provenance
```

`npm run release-check` guards the package contract before publishing: the
tarball must contain only `dist/`, `data/`, `LICENSE`, `NOTICE`,
`README.md`, `THIRD_PARTY.md` (plus the implicit `package.json`), the bin
must point at `dist/cli.js`, and the package must have zero runtime
dependencies. The licence and attribution files are kept byte-identical
between the repository root and `apps/cli`; the check enforces that.

## Licence and attribution

Apache-2.0. See [LICENSE](LICENSE), [NOTICE](NOTICE), and the
[THIRD_PARTY.md](THIRD_PARTY.md) ledger for ported material. Destination
paths in the ledger are repository-relative.
