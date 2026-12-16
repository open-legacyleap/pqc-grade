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
import type { SealedCitation } from "@/lib/envelope";
import { getRuleIds, ruleAnchor } from "@/lib/rules";
import { getSample, getSamples, targetDisplayLabel } from "@/lib/samples";
import { editionAnchor, editionIdForDocument } from "@/lib/standards";
import { severityStatus } from "@/lib/status";

// One pre-rendered sample detail (change pqcgrade-web-site, task 3.4;
// restyle-site-tailwind, design D6; expand-site-reference-and-samples,
// design D6/D7/D8): the full sealed result rendered verbatim — verdict with
// profile and reason, exposure/strength/agility grades, inventory, findings,
// libraries, suppressed matches, hybrid credits, agility, coverage and
// standards provenance, optional score, and provenance. Findings and
// citations link to reference entries only when the anchor exists.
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
    title: `${targetDisplayLabel(sample)} · sample report · PQC Grade`,
  };
}

const SECTION_HEADING = "text-xl font-semibold tracking-tight text-ink-950";
const TH =
  "whitespace-nowrap px-4 py-2.5 text-left font-mono text-xs font-medium uppercase tracking-wide text-ink-500";
const TD = "border-t border-ink-200 px-4 py-2.5 align-top text-ink-700";
const SMALL_TH =
  "whitespace-nowrap px-4 py-2.5 text-left font-mono text-xs font-medium uppercase tracking-wide text-ink-500";

function CitationDisplay({ citation }: { citation?: SealedCitation }) {
  if (!citation) return <span>—</span>;
  const editionId = editionIdForDocument(citation.document);
  return (
    <span className="text-xs text-ink-600">
      {editionId ? (
        <Link
          href={`/standards/#${editionAnchor(editionId)}`}
          className="font-medium text-accent-700 hover:underline"
        >
          {citation.document}
        </Link>
      ) : (
        citation.document
      )}{" "}
      · {citation.section}
      {citation.url ? (
        <>
          {" "}
          ·{" "}
          <a
            href={citation.url}
            className="text-accent-700 hover:underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            source
          </a>
        </>
      ) : null}
    </span>
  );
}

export default async function SampleDetail({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const sample = getSample(slug);
  if (!sample) notFound();

  const { envelope, meta } = sample;
  const { coverage, grades, verdict, standards } = envelope;
  const ruleIds = getRuleIds();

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
          <IllustrativeStamp envelope={envelope} label={targetDisplayLabel(sample)} />
          <div>
            <p className="font-mono text-xs font-medium uppercase tracking-widest text-ink-500">
              Sample report
            </p>
            <h1 className="mt-1 break-all text-3xl sm:text-4xl">
              {targetDisplayLabel(sample)}
            </h1>
            {meta?.repository && meta?.url ? (
              <p className="mt-2 text-sm text-ink-600" data-testid="sample-provenance">
                <a
                  href={meta.url}
                  className="font-medium text-accent-700 hover:underline"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {meta.repository}
                </a>
                {meta.commit ? (
                  <>
                    {" · "}
                    <span className="font-mono text-xs">{meta.commit}</span>
                  </>
                ) : null}
              </p>
            ) : null}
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
          {envelope.score ? (
            <div
              className="mt-4 rounded-card border border-ink-200 bg-white p-5 text-sm text-ink-600"
              data-testid="sealed-score"
            >
              <p className="font-mono text-xs uppercase tracking-wide text-ink-500">
                Estimated score
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold text-ink-950">
                {envelope.score.value}
                <span className="text-base font-normal text-ink-500">/100</span>
              </p>
              <p className="mt-1">
                basis <span className="font-mono">{envelope.score.basis}</span> ·
                uncapped <span className="font-mono">{envelope.score.uncapped}</span>
                {envelope.score.capped
                  ? ` · capped (${envelope.score.cap?.constant ?? "cap"}${
                      envelope.score.cap?.reason
                        ? `, ${envelope.score.cap.reason}`
                        : ""
                    })`
                  : " · not capped"}
              </p>
            </div>
          ) : null}
        </section>

        <section aria-labelledby="grades-heading" className="mt-10">
          <h2 id="grades-heading" className={SECTION_HEADING}>
            Grades
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <GradeTile
              label="Quantum exposure"
              testId="sealed-exposure"
              value={
                grades.exposure === null
                  ? "not graded"
                  : `${grades.exposure}/3`
              }
              caption="Quantum-vulnerable asymmetric exposure"
            />
            <GradeTile
              label="Primitive strength"
              testId="sealed-strength"
              value={
                <>
                  <span className="block text-base">
                    red {grades.strength.red} · yellow{" "}
                    {grades.strength.yellow}
                  </span>
                  <span className="mt-1 block text-lg">
                    {grades.strength.grade === null
                      ? "grade not raised"
                      : `grade ${grades.strength.grade}/3`}
                  </span>
                </>
              }
              caption="Weak and legacy primitives"
            />
            <GradeTile
              label="Crypto agility"
              testId="sealed-agility"
              value={
                grades.agility === null
                  ? "not graded"
                  : `${grades.agility}/3`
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
              <table className="w-full min-w-[48rem] border-collapse text-left text-sm">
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
                        <span className="block text-xs text-ink-500">
                          uses:{" "}
                          {Object.entries(entry.countsByUse)
                            .filter(([, count]) => count > 0)
                            .map(([use, count]) => `${use} ${count}`)
                            .join(", ") || "none"}
                          {" · "}
                          paths:{" "}
                          {Object.entries(entry.countsByPathClass)
                            .filter(([, count]) => count > 0)
                            .map(([pathClass, count]) => `${pathClass} ${count}`)
                            .join(", ") || "none"}
                        </span>
                      </td>
                      <td className={TD}>{entry.family}</td>
                      <td className={TD}>
                        {entry.status ? (
                          <>
                            {entry.status.status}
                            <span className="mt-1 block">
                              <CitationDisplay citation={entry.status.citation} />
                            </span>
                          </>
                        ) : (
                          "no status row"
                        )}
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
              <table className="w-full min-w-[60rem] border-collapse text-left text-sm">
                <thead className="bg-ink-50">
                  <tr>
                    <th className={TH}>Severity</th>
                    <th className={TH}>Rule</th>
                    <th className={TH}>Algorithm</th>
                    <th className={TH}>Location</th>
                    <th className={TH}>Path class</th>
                    <th className={TH}>Basis</th>
                    <th className={TH}>Citation</th>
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
                        {ruleIds.has(finding.rule) ? (
                          <Link
                            href={`/rules/#${ruleAnchor(finding.rule)}`}
                            className="text-accent-700 hover:underline"
                          >
                            {finding.rule}
                          </Link>
                        ) : (
                          finding.rule
                        )}
                        {finding.kind ? (
                          <span className="block font-sans text-xs text-ink-500">
                            {finding.kind}
                          </span>
                        ) : null}
                      </td>
                      <td className={TD}>
                        {finding.algorithm}
                        {finding.use || finding.family ? (
                          <span className="block text-xs text-ink-500">
                            {[finding.use, finding.family]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        ) : null}
                      </td>
                      <td className={`${TD} font-mono whitespace-nowrap`}>
                        {finding.file}:{finding.line}
                      </td>
                      <td className={TD}>{finding.pathClass.value}</td>
                      <td className={`${TD} font-mono`}>{finding.basis}</td>
                      <td className={TD}>
                        <CitationDisplay citation={finding.citation} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section aria-labelledby="libraries-heading">
            <h2 id="libraries-heading" className={SECTION_HEADING}>
              Libraries ({envelope.libraries.length})
            </h2>
            {envelope.libraries.length === 0 ? (
              <p className="mt-3 text-sm text-ink-600">
                No crypto libraries detected.
              </p>
            ) : (
              <div
                className="mt-4 overflow-x-auto rounded-card border border-ink-200 bg-white"
                data-testid="sealed-libraries"
              >
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="bg-ink-50">
                    <tr>
                      <th className={SMALL_TH}>Library</th>
                      <th className={SMALL_TH}>Kind</th>
                      <th className={SMALL_TH}>PQC path</th>
                    </tr>
                  </thead>
                  <tbody>
                    {envelope.libraries.map((library) => (
                      <tr key={`${library.ecosystem}-${library.name}-${library.version ?? ""}`}>
                        <td className={`${TD} font-mono text-ink-900`}>
                          {library.ecosystem}/{library.name}
                          {library.version ? `@${library.version}` : ""}
                        </td>
                        <td className={TD}>
                          {library.kind}
                          {library.crypto ? " · crypto" : ""}
                        </td>
                        <td className={TD}>
                          <span className="font-mono">{library.pqcPath}</span>
                          {library.snapshotMinVersion ? (
                            <span className="block text-xs text-ink-500">
                              min {library.snapshotMinVersion}
                            </span>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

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
              <dt className="text-ink-500">Config-selected algorithms</dt>
              <dd className="font-mono text-ink-900">
                {envelope.agility.configSelectedAlgorithms === undefined
                  ? "—"
                  : envelope.agility.configSelectedAlgorithms
                    ? "yes"
                    : "no"}
              </dd>
              <dt className="text-ink-500">Library PQC paths</dt>
              <dd className="font-mono text-ink-900">
                {(envelope.agility.libraryPaths ?? [])
                  .map((item) => `${item.name}: ${item.pqcPath}`)
                  .join(", ") || "none"}
              </dd>
              <dt className="text-ink-500">CBOM present</dt>
              <dd className="font-mono text-ink-900">
                {envelope.agility.cbomPresent ? "yes" : "no"}
              </dd>
            </dl>
          </section>
        </div>

        <section
          className="mt-10"
          aria-labelledby="suppressed-heading"
          data-testid="sealed-suppressed"
        >
          <h2 id="suppressed-heading" className={SECTION_HEADING}>
            Suppressed matches ({envelope.suppressed.total})
          </h2>
          {envelope.suppressed.matches.length === 0 ? (
            <p className="mt-3 text-sm text-ink-600">
              No matches were suppressed.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto rounded-card border border-ink-200 bg-white">
              <table className="w-full min-w-[44rem] border-collapse text-left text-sm">
                <thead className="bg-ink-50">
                  <tr>
                    <th className={TH}>Rule</th>
                    <th className={TH}>Location</th>
                    <th className={TH}>Source</th>
                    <th className={TH}>Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {envelope.suppressed.matches.map((match, index) => (
                    <tr key={`${match.rule}-${match.file}-${match.line}-${index}`}>
                      <td className={`${TD} font-mono text-ink-900`}>
                        {match.rule}
                      </td>
                      <td className={`${TD} font-mono whitespace-nowrap`}>
                        {match.file}:{match.line}
                      </td>
                      <td className={TD}>{match.source}</td>
                      <td className={TD}>{match.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="mt-10" aria-labelledby="hybrid-heading">
          <h2 id="hybrid-heading" className={SECTION_HEADING}>
            Hybrid credits ({envelope.hybridCredits.length})
          </h2>
          {envelope.hybridCredits.length === 0 ? (
            <p className="mt-3 text-sm text-ink-600">
              No hybrid constructions were credited.
            </p>
          ) : (
            <div
              className="mt-4 overflow-x-auto rounded-card border border-ink-200 bg-white"
              data-testid="sealed-hybrid"
            >
              <table className="w-full min-w-[52rem] border-collapse text-left text-sm">
                <thead className="bg-ink-50">
                  <tr>
                    <th className={TH}>Hybrid</th>
                    <th className={TH}>Classical component</th>
                    <th className={TH}>Location</th>
                    <th className={TH}>Surface</th>
                    <th className={TH}>Basis</th>
                    <th className={TH}>Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {envelope.hybridCredits.map((credit) => (
                    <tr key={credit.id}>
                      <td className={`${TD} font-mono text-ink-900`}>
                        {credit.hybrid}
                      </td>
                      <td className={TD}>{credit.classicalComponent}</td>
                      <td className={`${TD} font-mono whitespace-nowrap`}>
                        {credit.file}:{credit.line}
                      </td>
                      <td className={TD}>
                        {credit.surface}
                        {credit.inNonTransportConfig
                          ? " · non-transport config"
                          : ""}
                      </td>
                      <td className={`${TD} font-mono`}>{credit.basis}</td>
                      <td className={TD}>{credit.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section aria-labelledby="coverage-heading" className="mt-10">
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
            <dl className="mt-4 grid gap-2 sm:grid-cols-[10rem_1fr] sm:gap-x-4">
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
              <dt className="text-ink-500">Skipped files</dt>
              <dd className="text-ink-700">
                {coverage.skipped.length > 0
                  ? coverage.skipped
                      .map((item) => `${item.reason} (${item.count})`)
                      .join(", ")
                  : "none"}
              </dd>
              <dt className="text-ink-500">Unread candidates</dt>
              <dd className="font-mono text-ink-700">
                {coverage.unreadCandidates}
              </dd>
            </dl>
          </div>
          <Callout title="Not examined:" className="mt-4">
            {coverage.notExamined.join("; ")}
          </Callout>
        </section>

        <section aria-labelledby="standards-heading" className="mt-10">
          <h2 id="standards-heading" className={SECTION_HEADING}>
            Standards provenance
          </h2>
          <div
            className="mt-4 rounded-card border border-ink-200 bg-white p-5 text-sm"
            data-testid="sealed-standards"
          >
            <p className="font-mono text-ink-900">
              Standards data {standards.version} · PQC snapshot{" "}
              {standards.snapshot.version} ({standards.snapshot.date}
              {standards.snapshot.stale ? ", stale" : ", current"})
            </p>
            <p className="mt-1 text-xs text-ink-500">
              Sealed at scan time: the verification states below are the
              standards data as this scan recorded them, not their current
              state.
            </p>
            <ul className="mt-3 space-y-1 text-ink-600">
              {standards.editions.map((edition) => {
                const editionId = editionIdForDocument(edition.title) ?? edition.id;
                return (
                  <li key={edition.id}>
                    <Link
                      href={`/standards/#${editionAnchor(editionId)}`}
                      className="font-medium text-accent-700 hover:underline"
                    >
                      {edition.title}
                    </Link>{" "}
                    · {edition.edition} · {edition.verification}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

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
                {targetDisplayLabel(sample)}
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
