import Link from "next/link";

import { ExploreScan } from "@/components/explore-scan";
import { HeroHeaderSync } from "@/components/hero-header-sync";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ButtonLink } from "@/components/ui/button";
import { CommandBlock } from "@/components/ui/command-block";
import { SITE_BASE_PATH } from "@/lib/base-path";
import {
  SAMPLE_BADGE_SVG,
  SAMPLE_CBOM_EXCERPT,
  SAMPLE_REPORT_FACTS,
} from "@/lib/generated/artifacts";
import { getRulesData } from "@/lib/rules";
import { getSamples } from "@/lib/samples";
import { getShowcaseSamples } from "@/lib/showcase";
import { ASSESSMENT_URL } from "@/lib/site-nav";
import { editionAnchor, getStandardsData } from "@/lib/standards";

const COMMAND = "npx pqcgrade scan . --out-dir pqcgrade-out";
const SECTION_HEADING = "text-2xl font-semibold tracking-tight text-ink-950";
const CARD = "rounded-card border border-ink-200 bg-white p-5";

// Root marketing route (change marketing-wow-site, design D1-D6): a
// proof-first page serving developers, engineering leaders, and method
// evaluators. The hero keeps the existing above-the-fold contract (local
// command, privacy/no-network guarantee, coverage statement); the dark band
// is decorative ink + violet only, while status colors stay reserved for
// verdicts and severities. All sample values are sealed and rendered
// verbatim by ExploreScan; no route accepts a scan target.
export default function Home() {
  const samples = getSamples();
  const showcaseSamples = getShowcaseSamples(samples);
  const rules = getRulesData();
  const standards = getStandardsData();
  const gatedLanguages = rules.supported.filter((l) => l.passed).length;

  // Transition timeline facts come from the pinned standards data rather
  // than being re-authored on the page.
  const nistRows = standards.profiles.nist.rows;
  const vulnerableRow =
    nistRows.find(
      (row) =>
        /deprecated after \d{4}/i.test(row.status) &&
        /disallowed after \d{4}/i.test(row.status),
    ) ?? nistRows[0];
  const deprecatedYear =
    /deprecated after (\d{4})/i.exec(vulnerableRow?.status ?? "")?.[1] ?? "2030";
  const disallowedYear =
    /disallowed after (\d{4})/i.exec(vulnerableRow?.status ?? "")?.[1] ?? "2035";
  const ir8547 =
    standards.editions.find((edition) =>
      edition.title.toLowerCase().startsWith("nist ir 8547"),
    ) ?? standards.editions[0];
  const timelineAttribution = vulnerableRow?.citation ?? {
    document: ir8547?.title ?? "NIST IR 8547",
    section: "Tables 1–8",
    edition: ir8547?.edition ?? "October 2026",
  };

  return (
    <>
      <SiteHeader overHero />
      <main>
        <section
          className="hero hero-surface"
          data-hero
          aria-labelledby="hero-heading"
        >
          <div aria-hidden="true" className="hero-lattice" />
          <span aria-hidden="true" className="hero-scan-line" />

          <div className="mx-auto max-w-report px-4 pt-32 pb-10 sm:px-6 sm:pt-32 sm:pb-14 lg:px-8 lg:pt-36 lg:pb-20">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-x-14 lg:gap-y-6">
              <div className="min-w-0 lg:col-start-1 lg:row-start-1 lg:self-end">
                <p className="hidden items-center gap-2 font-mono text-xs font-medium uppercase tracking-widest text-accent-200 sm:flex">
                  <span
                    className="hero-pulse inline-block h-2 w-2 rounded-full bg-accent-300"
                    aria-hidden="true"
                  />
                  Post-quantum readiness scanner
                </p>
                <h1
                  id="hero-heading"
                  className="max-w-xl text-ink-50 sm:mt-3"
                >
                  How post-quantum ready is your codebase?
                </h1>
                <p className="hero-lede mt-4 max-w-prose text-base leading-relaxed text-ink-200 sm:mt-5 sm:text-lg">
                  PQC Grade is a static, offline scanner. Point it at a
                  repository and it inventories the cryptography, states a
                  readiness verdict with evidence, and says plainly what was
                  measured, what was estimated, and what was not scanned.
                </p>
              </div>

              <div className="hero-cta min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
                <div className="rounded-card border border-ink-700 bg-ink-900/60 p-3 sm:p-6">
                  <p className="font-mono text-xs font-medium uppercase tracking-wide text-ink-300">
                    Run it locally
                  </p>
                  <CommandBlock command={COMMAND} className="mt-2 sm:mt-3" />
                  <p className="hero-requirements mt-2 font-mono text-xs text-ink-300 sm:mt-3">
                    Node.js 20 or later.
                  </p>
                  <p
                    className="hero-coverage mt-2 font-mono text-xs text-ink-300 sm:mt-3"
                    data-testid="release-coverage"
                  >
                    Coverage in this release: {rules.rules.length} detector rules ·{" "}
                    {rules.inventoryRules.length} inventory rules ·{" "}
                    {gatedLanguages} gated languages ·{" "}
                    {standards.editions.length} pinned standards editions.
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
                <li className="rounded-card border border-ink-700 bg-white/5 px-3 py-2.5 text-sm leading-relaxed text-ink-200 sm:px-4 sm:py-3">
                  <strong className="font-semibold text-ink-50">
                    Local-first.
                  </strong>{" "}
                  The scan runs on your machine, makes no network requests, and
                  your code never leaves the building.
                </li>
                <li className="rounded-card border border-ink-700 bg-white/5 px-3 py-2.5 text-sm leading-relaxed text-ink-200 sm:px-4 sm:py-3">
                  <strong className="font-semibold text-ink-50">
                    Coverage is part of the claim.
                  </strong>{" "}
                  Source cryptography is inventoried and graded for quantum
                  exposure, primitive strength and crypto agility. Runtime TLS
                  negotiation, compiled binaries, and transitive dependency
                  code are not examined — and every report discloses exactly
                  that.
                </li>
              </ul>
            </div>
          </div>
          <HeroHeaderSync />
        </section>

        <div className="mx-auto max-w-report px-4 sm:px-6 lg:px-8">
          <section
            className="why-now border-b border-ink-200 py-12 sm:py-16"
            aria-labelledby="why-now-heading"
          >
            <div className="max-w-prose">
              <p className="font-mono text-xs font-medium uppercase tracking-widest text-accent-700">
                Why now
              </p>
              <h2 id="why-now-heading" className="mt-2 text-2xl sm:text-3xl">
                The transition clock is already running
              </h2>
              <p className="mt-4 leading-relaxed text-ink-600">
                Quantum-vulnerable asymmetric algorithms have dated deprecation
                and disallowance milestones in the pinned standards. Knowing
                where your codebase stands today is what makes migration
                planning concrete.
              </p>
            </div>

            <ol className="timeline mt-8 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-3">
              <li className={`${CARD} border-t-4 border-t-accent-600`}>
                <p className="font-mono text-xs font-semibold uppercase tracking-wide text-accent-700">
                  {ir8547?.edition ?? "October 2026"}
                </p>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink-950">
                  {ir8547?.title ?? timelineAttribution.document}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-ink-600">
                  Pinned transition guidance published; verification state:{" "}
                  {ir8547?.verification ?? "verified"}.
                </p>
              </li>
              <li className={`${CARD} border-t-4 border-t-accent-600`}>
                <p className="font-mono text-xs font-semibold uppercase tracking-wide text-accent-700">
                  Deprecated after
                </p>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink-950">
                  {deprecatedYear}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-ink-600">
                  RSA, ECDSA, ECDH, DH, DSA and the EdDSA/ECDH families are
                  quantum-vulnerable under the pinned NIST timeline.
                </p>
              </li>
              <li className={`${CARD} border-t-4 border-t-accent-600`}>
                <p className="font-mono text-xs font-semibold uppercase tracking-wide text-accent-700">
                  Disallowed after
                </p>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink-950">
                  {disallowedYear}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-ink-600">
                  The same quantum-vulnerable algorithms are disallowed under
                  the pinned transition guidance.
                </p>
              </li>
            </ol>

            <div className="mt-5 flex flex-col gap-3 border-t border-ink-200 pt-4 text-sm text-ink-600 sm:flex-row sm:items-center sm:justify-between">
              <p data-testid="timeline-attribution">
                Source:{" "}
                {ir8547 ? (
                  <Link
                    href={`/standards/#${editionAnchor(ir8547.id)}`}
                    className="font-medium text-accent-700 hover:underline"
                  >
                    {timelineAttribution.document}
                  </Link>
                ) : (
                  timelineAttribution.document
                )}
                , {timelineAttribution.section} ({timelineAttribution.edition}),
                from the pinned standards data.{" "}
                <Link
                  href="/standards/"
                  className="font-medium text-accent-700 hover:underline"
                >
                  Compare the standards
                </Link>
              </p>
              <a
                href={ASSESSMENT_URL}
                className="shrink-0 font-semibold text-accent-700 hover:text-accent-800 hover:underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                $0 Assessment →
              </a>
            </div>
          </section>

          <section
            className="explore-scan border-b border-ink-200 py-12 sm:py-16"
            aria-labelledby="showcase-heading"
          >
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="max-w-prose">
                <p className="font-mono text-xs font-medium uppercase tracking-widest text-accent-700">
                  Sealed reports, explored
                </p>
                <h2 id="showcase-heading" className="mt-2 text-2xl sm:text-3xl">
                  Explore a real scan
                </h2>
                <p className="mt-3 leading-relaxed text-ink-600">
                  Switch between real scans of public repositories, filter
                  findings by sealed status, and inspect the evidence behind
                  each one. Every value is rendered verbatim from the committed
                  report.
                </p>
              </div>
              <Link
                href="/samples/"
                className="text-sm font-medium text-accent-700 hover:underline"
              >
                All samples
              </Link>
            </div>
            <div className="mt-6">
              <ExploreScan samples={showcaseSamples} />
            </div>
          </section>

          <section
            className="credibility border-b border-ink-200 py-12 sm:py-16"
            aria-labelledby="credibility-heading"
          >
            <div className="max-w-prose">
              <p className="font-mono text-xs font-medium uppercase tracking-widest text-accent-700">
                For method reviewers
              </p>
              <h2 id="credibility-heading" className="mt-2 text-2xl sm:text-3xl">
                Built to be checked
              </h2>
              <p className="mt-3 leading-relaxed text-ink-600">
                PQC Grade is a static analysis tool, not an audit. Its claims
                are meant to be inspected, reproduced, and argued with.
              </p>
            </div>
            <ul className="mt-6 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
              <li className={CARD}>
                <h3 className="text-base font-semibold text-ink-950">
                  Deterministic output
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-600">
                  Identical input and options produce byte-identical reports —
                  the output validates against the published result schema.
                </p>
              </li>
              <li className={CARD}>
                <h3 className="text-base font-semibold text-ink-950">
                  A citation on every rule
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-600">
                  Every rule, standard status row, and finding carries a pinned
                  standards citation with edition provenance.
                </p>
              </li>
              <li className={CARD}>
                <h3 className="text-base font-semibold text-ink-950">
                  Measured versus estimated
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-600">
                  Every finding states its basis: measured from parsed
                  structures or estimated from pattern matches.
                </p>
              </li>
              <li className={CARD}>
                <h3 className="text-base font-semibold text-ink-950">
                  Zero runtime dependencies
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-600">
                  One static, offline scanner with no runtime npm
                  dependencies, Node.js 20 or later, and no network calls by
                  default.
                </p>
              </li>
              <li className={CARD}>
                <h3 className="text-base font-semibold text-ink-950">
                  Apache-2.0 licence
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-600">
                  Open source under Apache-2.0; the standards data and rules
                  carry provenance in the repository.
                </p>
              </li>
              <li className={CARD}>
                <h3 className="text-base font-semibold text-ink-950">
                  Not-examined surfaces disclosed
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-600">
                  Runtime TLS negotiation, compiled binaries, transitive
                  dependency code, and other surfaces are not examined — and
                  every report discloses exactly that.
                </p>
              </li>
            </ul>
            <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 border-t border-ink-200 pt-4 text-sm">
              <Link href="/method/" className="font-medium text-accent-700 hover:underline">
                Read the method
              </Link>
              <Link href="/rules/" className="font-medium text-accent-700 hover:underline">
                Detection rules
              </Link>
              <Link href="/standards/" className="font-medium text-accent-700 hover:underline">
                Standards
              </Link>
              <Link href="/outputs/" className="font-medium text-accent-700 hover:underline">
                Outputs
              </Link>
            </div>
          </section>

          <section
            className="outputs border-b border-ink-200 py-12 sm:py-16"
            aria-labelledby="outputs-heading"
          >
            <div className="max-w-prose">
              <p className="font-mono text-xs font-medium uppercase tracking-widest text-accent-700">
                One scan, several artifacts
              </p>
              <h2 id="outputs-heading" className="mt-2 text-2xl sm:text-3xl">
                What one scan writes
              </h2>
              <p className="mt-3 leading-relaxed text-ink-600">
                Each output carries coverage and measured-versus-estimated
                statements. These previews come from committed demo artifacts,
                not a live scan.
              </p>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
              <article className={CARD} data-testid="output-report">
                <p className="font-mono text-xs font-semibold uppercase tracking-wide text-accent-700">
                  Report
                </p>
                <h3 className="mt-2 text-base font-semibold text-ink-950">
                  report.json · report.md · report.html
                </h3>
                <dl className="mt-3 space-y-1 text-sm text-ink-600">
                  <div className="flex flex-wrap gap-x-2">
                    <dt className="text-ink-500">Verdict</dt>
                    <dd className="font-mono text-ink-900">
                      {SAMPLE_REPORT_FACTS.verdict} ({SAMPLE_REPORT_FACTS.profile})
                    </dd>
                  </div>
                  <div className="flex flex-wrap gap-x-2">
                    <dt className="text-ink-500">Reason</dt>
                    <dd className="font-mono text-ink-900">
                      {SAMPLE_REPORT_FACTS.reason ?? "—"}
                    </dd>
                  </div>
                  <div className="flex flex-wrap gap-x-2">
                    <dt className="text-ink-500">Coverage</dt>
                    <dd className="font-mono text-ink-900">
                      {SAMPLE_REPORT_FACTS.filesScanned}/
                      {SAMPLE_REPORT_FACTS.filesTotal} files
                    </dd>
                  </div>
                </dl>
              </article>

              <article className={CARD} data-testid="output-cbom">
                <p className="font-mono text-xs font-semibold uppercase tracking-wide text-accent-700">
                  CBOM
                </p>
                <h3 className="mt-2 text-base font-semibold text-ink-950">
                  CycloneDX 1.6 bill of materials
                </h3>
                <pre className="mt-3 overflow-hidden whitespace-pre-wrap break-words rounded-card border border-ink-200 bg-ink-50 p-3 font-mono text-xs leading-relaxed text-ink-800">
                  {SAMPLE_CBOM_EXCERPT}
                </pre>
              </article>

              <article className={CARD} data-testid="output-badge">
                <p className="font-mono text-xs font-semibold uppercase tracking-wide text-accent-700">
                  Badge
                </p>
                <h3 className="mt-2 text-base font-semibold text-ink-950">
                  Self-contained SVG badge
                </h3>
                <div
                  className="badge-preview mt-4 overflow-hidden rounded-card border border-ink-200 bg-ink-50 p-4"
                  dangerouslySetInnerHTML={{ __html: SAMPLE_BADGE_SVG }}
                />
                <p className="mt-3 text-sm leading-relaxed text-ink-600">
                  States verdict, profile, scan month, and coverage — with no
                  third-party name, logo, or link.
                </p>
              </article>
            </div>

            <div className="mt-8 rounded-card border border-ink-200 bg-ink-50/60 p-4 sm:p-6">
              <p className="font-mono text-xs font-medium uppercase tracking-wide text-ink-500">
                Run it on your repository
              </p>
              <CommandBlock command={COMMAND} className="mt-3" />
              <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                <a
                  href={ASSESSMENT_URL}
                  className="font-semibold text-accent-700 hover:text-accent-800 hover:underline"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  $0 Assessment →
                </a>
                <Link href="/outputs/" className="font-medium text-accent-700 hover:underline">
                  Output formats
                </Link>
              </div>
            </div>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
