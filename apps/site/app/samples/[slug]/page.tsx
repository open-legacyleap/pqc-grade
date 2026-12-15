import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { IllustrativeStamp } from "@/components/illustrative-stamp";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Callout } from "@/components/ui/callout";
import { GradeTile } from "@/components/ui/grade-tile";
import { StatusChip } from "@/components/ui/status-chip";
import { VerdictCard } from "@/components/ui/verdict-card";
import { getSample, getSamples } from "@/lib/samples";
import { severityStatus } from "@/lib/status";

// One pre-rendered sample detail (change pqcgrade-web-site, task 3.4;
// restyle-site-tailwind, design D6): the sealed result rendered verbatim —
// verdict with profile and reason, SEC-11/SEC-12/SEC-13 grades, inventory,
// findings, agility, coverage and not-examined surfaces, provenance.
// Unknown slugs serve the not-found document (dynamicParams = false).

export function generateStaticParams() {
  return getSamples().map((sample) => ({ slug: sample.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const sample = getSample(slug);
  if (!sample) return { title: "Not found — PQC Grade" };
  return {
    title: `${sample.envelope.target} · illustrative sample · PQC Grade`,
  };
}

const SECTION_HEADING = "text-xl font-semibold tracking-tight text-ink-950";
const TH =
  "whitespace-nowrap px-4 py-2.5 text-left font-mono text-xs font-medium uppercase tracking-wide text-ink-500";
const TD = "border-t border-ink-200 px-4 py-2.5 align-top text-ink-700";

export default async function SampleDetail({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const sample = getSample(slug);
  if (!sample) notFound();

  const { envelope } = sample;
  const { coverage, grades, verdict } = envelope;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-report px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <Link
          href="/samples/"
          className="text-sm font-medium text-accent-700 hover:underline"
        >
          ← all samples
        </Link>

        <div className="mt-6 space-y-4">
          <IllustrativeStamp envelope={envelope} />
          <div>
            <p className="font-mono text-xs font-medium uppercase tracking-widest text-ink-500">
              Sample report
            </p>
            <h1 className="mt-1 break-all text-3xl sm:text-4xl">
              {envelope.target}
            </h1>
          </div>
        </div>

        <section aria-labelledby="verdict-heading" className="mt-10">
          <h2 id="verdict-heading" className={SECTION_HEADING}>
            Verdict
          </h2>
          <VerdictCard
            verdict={verdict.verdict}
            profile={envelope.profile}
            ranked={verdict.ranked}
            confidence={verdict.confidence}
            basis={verdict.basis}
            reason={verdict.reason}
            testId="sealed-verdict"
            className="mt-4"
          />
        </section>

        <section aria-labelledby="grades-heading" className="mt-10">
          <h2 id="grades-heading" className={SECTION_HEADING}>
            Grades
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <GradeTile
              label="SEC-11 exposure"
              testId="sealed-sec11"
              value={
                grades.sec11Exposure === null
                  ? "not graded"
                  : `${grades.sec11Exposure}/3`
              }
              caption="Quantum-vulnerable asymmetric exposure"
            />
            <GradeTile
              label="SEC-12 strength"
              testId="sealed-sec12"
              value={
                <>
                  <span className="block text-base">
                    red {grades.sec12Strength.red} · yellow{" "}
                    {grades.sec12Strength.yellow}
                  </span>
                  <span className="mt-1 block text-lg">
                    {grades.sec12Strength.grade === null
                      ? "grade not raised"
                      : `grade ${grades.sec12Strength.grade}/3`}
                  </span>
                </>
              }
              caption="Weak and legacy primitives"
            />
            <GradeTile
              label="SEC-13 agility"
              testId="sealed-sec13"
              value={
                grades.sec13Agility === null
                  ? "not graded"
                  : `${grades.sec13Agility}/3`
              }
              caption="Crypto agility and PQC readiness"
            />
          </div>
        </section>

        <section aria-labelledby="inventory-heading" className="mt-10">
          <h2 id="inventory-heading" className={SECTION_HEADING}>
            Cryptographic inventory ({envelope.inventory.length})
          </h2>
          {envelope.inventory.length === 0 ? (
            <p className="mt-3 text-sm leading-relaxed text-ink-600">
              None found in scanned source. An empty inventory is not evidence
              that no cryptography is used.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto rounded-card border border-ink-200 bg-white">
              <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
                <thead className="bg-ink-50">
                  <tr>
                    <th className={TH}>Algorithm</th>
                    <th className={TH}>Family</th>
                    <th className={TH}>Status</th>
                    <th className={TH}>Quantum-vulnerable</th>
                  </tr>
                </thead>
                <tbody>
                  {envelope.inventory.map((entry, index) => (
                    <tr key={`${entry.algorithm}-${index}`}>
                      <td className={`${TD} font-mono text-ink-900`}>
                        {entry.algorithm}
                      </td>
                      <td className={TD}>{entry.family}</td>
                      <td className={TD}>
                        {entry.status
                          ? `${entry.status.status} (${entry.status.citation.document})`
                          : "no status row"}
                      </td>
                      <td className={TD}>
                        {entry.quantumVulnerable ? "yes" : "no"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section aria-labelledby="findings-heading" className="mt-10">
          <h2 id="findings-heading" className={SECTION_HEADING}>
            Findings ({envelope.findings.length})
          </h2>
          {envelope.findings.length === 0 ? (
            <p className="mt-3 text-sm text-ink-600">
              No findings raised under this profile.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto rounded-card border border-ink-200 bg-white">
              <table className="w-full min-w-[52rem] border-collapse text-left text-sm">
                <thead className="bg-ink-50">
                  <tr>
                    <th className={TH}>Severity</th>
                    <th className={TH}>Rule</th>
                    <th className={TH}>Algorithm</th>
                    <th className={TH}>Location</th>
                    <th className={TH}>Path class</th>
                    <th className={TH}>Basis</th>
                  </tr>
                </thead>
                <tbody>
                  {envelope.findings.map((finding) => (
                    <tr key={finding.id}>
                      <td className={TD}>
                        {finding.severity ? (
                          <StatusChip token={severityStatus(finding.severity)}>
                            {finding.severity}
                          </StatusChip>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className={`${TD} font-mono text-ink-900`}>
                        {finding.rule}
                      </td>
                      <td className={TD}>{finding.algorithm}</td>
                      <td className={`${TD} font-mono whitespace-nowrap`}>
                        {finding.file}:{finding.line}
                      </td>
                      <td className={TD}>{finding.pathClass.value}</td>
                      <td className={`${TD} font-mono`}>{finding.basis}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section aria-labelledby="agility-heading">
            <h2 id="agility-heading" className={SECTION_HEADING}>
              Agility
            </h2>
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 rounded-card border border-ink-200 bg-white p-5 text-sm">
              <dt className="text-ink-500">Call-site files</dt>
              <dd
                className="font-mono text-ink-900"
                data-testid="sealed-agility"
              >
                {envelope.agility.callSiteFiles} (
                {envelope.agility.coreCallSiteFiles} core)
              </dd>
              <dt className="text-ink-500">CBOM present</dt>
              <dd className="font-mono text-ink-900">
                {envelope.agility.cbomPresent ? "yes" : "no"}
              </dd>
            </dl>
          </section>

          <section aria-labelledby="coverage-heading">
            <h2 id="coverage-heading" className={SECTION_HEADING}>
              Coverage
            </h2>
            <div className="mt-4 rounded-card border border-ink-200 bg-white p-5 text-sm">
              <p
                className="font-mono text-ink-900"
                data-testid="sealed-coverage"
              >
                {coverage.filesScanned}/{coverage.filesTotal} files scanned
                {coverage.scopeLimited ? " · scope limited" : ""}
              </p>
              <dl className="mt-4 grid gap-2 sm:grid-cols-[8rem_1fr] sm:gap-x-4">
                <dt className="text-ink-500">Detected languages</dt>
                <dd className="text-ink-700">
                  {coverage.detectedLanguages.length > 0
                    ? coverage.detectedLanguages
                        .map((l) => `${l.language} (${l.fileCount})`)
                        .join(", ")
                    : "none"}
                </dd>
                <dt className="text-ink-500">Uncovered languages</dt>
                <dd className="text-ink-700">
                  {coverage.uncoveredLanguages.length > 0
                    ? coverage.uncoveredLanguages
                        .map((l) => `${l.language} (${l.fileCount})`)
                        .join(", ")
                    : "none"}
                </dd>
              </dl>
            </div>
            <Callout title="Not examined:" className="mt-4">
              {coverage.notExamined.join("; ")}
            </Callout>
          </section>
        </div>

        <section aria-labelledby="provenance-heading" className="mt-10">
          <h2 id="provenance-heading" className={SECTION_HEADING}>
            Provenance
          </h2>
          <dl
            className="mt-4 grid grid-cols-1 gap-4 rounded-card border border-ink-200 bg-white p-5 text-sm sm:grid-cols-2"
            data-testid="sealed-provenance"
          >
            <div>
              <dt className="font-mono text-xs uppercase tracking-wide text-ink-500">
                Scanner
              </dt>
              <dd className="mt-1 font-mono text-ink-900">
                {envelope.tool.name} {envelope.tool.version}
              </dd>
            </div>
            <div>
              <dt className="font-mono text-xs uppercase tracking-wide text-ink-500">
                Scan time
              </dt>
              <dd className="mt-1 font-mono break-all text-ink-900">
                {envelope.scanTime}
              </dd>
            </div>
            <div>
              <dt className="font-mono text-xs uppercase tracking-wide text-ink-500">
                Target
              </dt>
              <dd className="mt-1 font-mono break-all text-ink-900">
                {envelope.target}
              </dd>
            </div>
            <div>
              <dt className="font-mono text-xs uppercase tracking-wide text-ink-500">
                Profile
              </dt>
              <dd className="mt-1 font-mono text-ink-900">
                {envelope.profile}
              </dd>
            </div>
          </dl>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
