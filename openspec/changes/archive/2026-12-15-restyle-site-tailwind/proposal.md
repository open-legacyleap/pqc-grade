# Proposal

## Why

The public website pulls in the full Carbon stylesheet (~1.2 MB raw CSS) and
IBM Plex font bundle to render two components (Button and Tag), consumes
~387 KB of the 450 KB gzipped first-load JS budget, and still looks like
unstyled scaffold: no type scale, one 60rem column for both prose and report
tables, and status colors used as plain text (warning yellow on white is
nearly unreadable). The site needs a visual language that reads as a precise
security/audit tool, at a fraction of the weight, and without an IBM-flavored
identity.

## What Changes

- Replace Carbon (`@carbon/react`, `@carbon/styles`) and `@ibm/plex` with
  Tailwind CSS v4 (`tailwindcss`, `@tailwindcss/postcss`) and a small in-repo
  component layer; self-host Geist Sans / Geist Mono via `next/font/local`.
- Introduce a token layer in `apps/site/app/globals.css`: neutral ink scale,
  the existing PQC violet accent, and reserved status tokens (foreground,
  background, border per token) that meet text contrast requirements.
- Render verdicts and severities as labelled status chips driven through
  `lib/status.ts`, never color-only text; keep all other content neutral.
- Add report-oriented components: button, status chip, verdict card, grade
  tile, callout, and command block; restyle header, footer, illustrative
  stamp, and all four route templates (home, method, sample gallery, sample
  detail) plus the not-found route.
- Preserve the existing content and sealed-rendering contracts: same routes,
  copy, `data-testid`s, semantic class hooks used by tests, and the
  site/CLI boundary.
- **BREAKING (spec):** replace the `web-site` requirement "Carbon visual
  language with reserved status color" with a neutral visual language +
  reserved status color requirement that no longer mandates Carbon.

## Capabilities

### New Capabilities

- (none)

### Modified Capabilities

- `web-site`: the styling requirement changes from Carbon-mandated to a
  neutral, PQC Grade-owned visual language with reserved status color; all
  route, labeling, rendering, and boundary requirements are unchanged.

## Impact

- `apps/site/package.json` and `package-lock.json`: remove `@carbon/react`,
  `@carbon/styles`, `@ibm/plex`; add `tailwindcss`, `@tailwindcss/postcss`,
  `geist`. Add PostCSS config.
- `apps/site/app/globals.css`, `apps/site/app/layout.tsx`: replace Carbon
  import and theme overrides with Tailwind import, tokens, and self-hosted
  fonts.
- `apps/site/lib/status.ts`, `apps/site/lib/status.test.ts`: status CSS vars
  move from `--cds-support-*` to `--color-status-*`; the no-hardcoded-hex and
  token-ownership guards stay.
- `apps/site/components/**`, `apps/site/app/**/page.tsx`, `not-found.tsx`:
  restyle with Tailwind utilities plus `components/ui/*`.
- `README.md`, `THIRD_PARTY.md`: update styling description and attribution
  ledger (Carbon/Plex out, Geist in if required by licence terms).
- No changes to `apps/cli`, sample envelopes, build/export pipeline, base
  path, or deployment workflow.
