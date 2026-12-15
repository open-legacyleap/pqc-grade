# Apply notes — pqcgrade-web-site

## Gate results (clean checkout: `npm ci` from lockfile, build outputs wiped)

Run 2026-12-15 (Asia/Calcutta):

| Gate | Result |
| --- | --- |
| `npm test` (root delegation) | CLI 272/272 pass · site 54/54 pass (8 files) |
| `npm run check:site-boundary` | clean (apps/site served graph) |
| `npm run build` (CLI + site) | all routes prerendered; `/samples/bundled-fixtures` SSG; postbuild `.nojekyll` + export assertion OK |
| `npm run check:bundle -w site` | first-load JS 391.8 KB gzipped (budget 450 KB) |
| `npm run typecheck` | clean (both workspaces) |
| `npm run release-check` | brand check clean (452 files) · tarball parity OK (`pqcgrade@0.1.0`, zero runtime dependencies) |

## Findings fixed during the clean run

- `app/page.test.tsx` teaser assertion was stale after the Carbon Button
  href gained the deployment base path; now matches the gallery path suffix.
- A source comment in `lib/samples.ts` named the upstream product outside
  the allowed files; reworded (the brand check caught it — working as
  designed).

## Limitations and pending items

- **GitHub-side CI not verified**: the repository has no git remote
  configured, so `.github/workflows/pages.yml` could not be exercised on
  GitHub. The YAML was validated (js-yaml) and every step it runs was
  executed locally and passes. Deploy gating (`main` + push only) is
  expressed in the job condition. One-time setup remains: Settings → Pages
  → Source: GitHub Actions.
- **Visual review checkpoint** (task 2.3): the theme override is verified
  by pixel sampling (violet accent present, zero IBM-blue pixels) and a
  screenshot was captured during implementation. A human visual review is
  still recommended before merge: `npm run dev -w site` and view
  `http://localhost:3000/pqcgrade/`.
- **`SITE_BASE` is a placeholder** (`https://element5.github.io/pqcgrade`,
  derived from the repo path; no git remote exists yet). Flip
  `apps/site/lib/base-path.ts` when hosting is decided — one value, full
  rebuild.
- **npm cache workaround**: this machine's global npm cache contains
  root-owned files (EPERM). `release-check` packs with a repo-local cache
  (`.npm-cache/`, gitignored); CI uses the default cache. No action needed
  beyond awareness.
- **Sealed sample**: one envelope (`bundled-fixtures`, scan of the bundled
  fixture corpus, verdict `in-transition`) is committed. More samples:
  `npm run seal -w site [target] [name]`, then commit the result.
