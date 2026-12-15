import Link from "next/link";

import { IllustrativeStamp } from "@/components/illustrative-stamp";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ButtonLink } from "@/components/ui/button";
import { CommandBlock } from "@/components/ui/command-block";
import { GradeTile } from "@/components/ui/grade-tile";
import { VerdictCard } from "@/components/ui/verdict-card";
import { SITE_BASE_PATH } from "@/lib/base-path";
import { getRulesData } from "@/lib/rules";
import { getSamples, targetDisplayLabel } from "@/lib/samples";
import { getStandardsData } from "@/lib/standards";

const COMMAND = "npx pqcgrade scan . --out-dir pqcgrade-out";

// Marketing route (change pqcgrade-web-site, task 2.5; restyle-site-tailwind,
// design D6): the local install-and-scan command is the primary call to
// action; the coverage statement and the privacy/no-network guarantee sit in
// the hero with it. The report teaser is the sample gallery, with its
// per-sample illustrative stamp. No repository input and no scan surface
// exist on the site (web-site spec).
export default function Home() {
  const samples = getSamples();
  const teaser = samples[0];
  const rules = getRulesData();
  const standards = getStandardsData();
  const gatedLanguages = rules.supported.filter((l) => l.passed).length;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-report px-4 sm:px-6 lg:px-8">
        <section className="hero grid grid-cols-1 gap-6 border-b border-ink-200 py-8 sm:py-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-x-14 lg:gap-y-6 lg:py-20">
          <div className="min-w-0 lg:col-start-1 lg:row-start-1 lg:self-end">
            <p className="hidden font-mono text-xs font-medium uppercase tracking-widest text-accent-700 sm:block">
              Post-quantum readiness scanner
            </p>
            <h1 className="max-w-xl sm:mt-3">
              How post-quantum ready is your codebase?
            </h1>
            <p className="hero-lede mt-4 max-w-prose text-base leading-relaxed text-ink-600 sm:mt-5 sm:text-lg">
              PQC Grade is a static, offline scanner. Point it at a repository
              and it inventories the cryptography, states a readiness verdict
              with evidence, and says plainly what was measured, what was
              estimated, and what was not scanned.
            </p>
          </div>

          <div className="hero-cta min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
            <div className="rounded-card border border-ink-200 bg-ink-50/60 p-3 sm:p-6">
              <p className="font-mono text-xs font-medium uppercase tracking-wide text-ink-500">
                Run it locally
              </p>
              <CommandBlock command={COMMAND} className="mt-2 sm:mt-3" />
              <p className="hero-requirements mt-2 font-mono text-xs text-ink-500 sm:mt-3">
                Node.js 20 or later.
              </p>
              <p
                className="hero-coverage mt-2 font-mono text-xs text-ink-500 sm:mt-3"
                data-testid="release-coverage"
              >
                Coverage in this release: {rules.rules.length} detector rules ·{" "}
                {rules.inventoryRules.length} inventory rules ·{" "}
                {gatedLanguages} gated languages · {standards.editions.length}{" "}
                pinned standards editions.
              </p>
              <div className="mt-4 sm:mt-5">
                {/* A raw anchor does not get next/link's basePath, so
                    prefix from the single deployment value. */}
                <ButtonLink
                  href={`${SITE_BASE_PATH}/samples/`}
                  variant="secondary"
                  size="sm"
                >
                  See sample reports
                </ButtonLink>
              </div>
            </div>
          </div>

          <ul className="hero-assurances grid grid-cols-1 gap-2 sm:gap-3 lg:col-start-1 lg:row-start-2 lg:self-start">
            <li className="rounded-card border border-ink-200 bg-ink-50/60 px-3 py-2.5 text-sm leading-relaxed text-ink-600 sm:px-4 sm:py-3">
              <strong className="font-semibold text-ink-900">
                Local-first.
              </strong>{" "}
              The scan runs on your machine, makes no network requests, and
              your code never leaves the building.
            </li>
            <li className="rounded-card border border-ink-200 bg-ink-50/60 px-3 py-2.5 text-sm leading-relaxed text-ink-600 sm:px-4 sm:py-3">
              <strong className="font-semibold text-ink-900">
                Coverage is part of the claim.
              </strong>{" "}
              Source cryptography is inventoried and graded for quantum
              exposure, primitive strength and crypto agility. Runtime TLS
              negotiation, compiled binaries, and
              transitive dependency code are not examined — and every report
              discloses exactly that.
            </li>
          </ul>
        </section>

        {teaser ? (
          <section
            className="teaser border-b border-ink-200 py-12"
            aria-labelledby="teaser-heading"
          >
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 id="teaser-heading">Sample report</h2>
              <Link
                href="/samples/"
                className="text-sm font-medium text-accent-700 hover:underline"
              >
                All samples
              </Link>
            </div>
            <IllustrativeStamp envelope={teaser.envelope} label={targetDisplayLabel(teaser)} />
            <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-[1.05fr_1fr]">
              <VerdictCard
                verdict={teaser.envelope.verdict.verdict}
                profile={teaser.envelope.profile}
              >
                <p className="mt-4 text-sm text-ink-600">
                  {teaser.envelope.coverage.filesScanned}/
                  {teaser.envelope.coverage.filesTotal} files scanned
                  {" · "}
                  {teaser.envelope.grades.strength.red} red /{" "}
                  {teaser.envelope.grades.strength.yellow} yellow ·{" "}
                  {teaser.envelope.libraries.length} libraries ·{" "}
                  {teaser.envelope.coverage.detectedLanguages.length} languages
                </p>
                <p className="mt-2 text-sm">
                  <Link
                    href={`/samples/${teaser.slug}/`}
                    className="font-medium text-accent-700 hover:underline"
                  >
                    View the full sample report
                  </Link>
                </p>
              </VerdictCard>
              <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-3">
                <GradeTile
                  label="Quantum exposure"
                  value={
                    teaser.envelope.grades.exposure === null
                      ? "not graded"
                      : `${teaser.envelope.grades.exposure}/3`
                  }
                  caption="Quantum-vulnerable asymmetric crypto"
                />
                <GradeTile
                  label="Primitive strength"
                  value={`red ${teaser.envelope.grades.strength.red} · yellow ${teaser.envelope.grades.strength.yellow}`}
                  caption={
                    teaser.envelope.grades.strength.grade === null
                      ? "grade not raised"
                      : `grade ${teaser.envelope.grades.strength.grade}/3`
                  }
                />
                <GradeTile
                  label="Crypto agility"
                  value={
                    teaser.envelope.grades.agility === null
                      ? "not graded"
                      : `${teaser.envelope.grades.agility}/3`
                  }
                  caption="Crypto agility and PQC readiness"
                />
              </div>
            </div>
          </section>
        ) : null}

        <section className="features border-b border-ink-200 py-12">
          <h2>What one scan produces</h2>
          <ul className="mt-5 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-3">
            <li className="rounded-card border border-ink-200 p-5">
              <span className="font-mono text-xs font-semibold uppercase tracking-wide text-ink-500">
                Quantum exposure
              </span>
              <p className="mt-2 text-sm leading-relaxed text-ink-600">
                Quantum-vulnerable asymmetric crypto, with exposure grade and
                standards citation.
              </p>
            </li>
            <li className="rounded-card border border-ink-200 p-5">
              <span className="font-mono text-xs font-semibold uppercase tracking-wide text-ink-500">
                Primitive strength
              </span>
              <p className="mt-2 text-sm leading-relaxed text-ink-600">
                Weak and legacy primitives, red and yellow under the selected
                profile.
              </p>
            </li>
            <li className="rounded-card border border-ink-200 p-5">
              <span className="font-mono text-xs font-semibold uppercase tracking-wide text-ink-500">
                Crypto agility
              </span>
              <p className="mt-2 text-sm leading-relaxed text-ink-600">
                Crypto agility and PQC readiness: centralization,
                configuration, library PQC paths.
              </p>
            </li>
          </ul>
          <div className="mt-6 flex flex-col gap-3 border-t border-ink-200 pt-5 text-sm text-ink-600 sm:flex-row sm:items-center sm:justify-between">
            <p>
              Outputs: a verdict with JSON, Markdown and HTML reports, a
              CycloneDX 1.6 CBOM, and a badge — each carrying coverage and
              basis statements.
            </p>
            <span className="flex shrink-0 flex-wrap gap-4">
              <Link
                href="/method/"
                className="font-medium text-accent-700 hover:underline"
              >
                Read the method
              </Link>
              <Link
                href="/rules/"
                className="font-medium text-accent-700 hover:underline"
              >
                Detection rules
              </Link>
              <Link
                href="/standards/"
                className="font-medium text-accent-700 hover:underline"
              >
                Standards
              </Link>
            </span>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
