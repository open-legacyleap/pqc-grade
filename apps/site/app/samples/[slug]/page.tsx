import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { IllustrativeStamp } from "@/components/illustrative-stamp";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getSample, getSamples } from "@/lib/samples";
import { STATUS_CSS_VAR, severityStatus, verdictStatus } from "@/lib/status";

// One pre-rendered sample detail (change pqcgrade-web-site, task 3.4):
// the sealed result rendered verbatim — verdict with profile and reason,
// SEC-11/SEC-12/SEC-13 grades, inventory, findings, agility, coverage and
// not-examined surfaces, provenance. Unknown slugs serve the not-found
// document (dynamicParams = false).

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

function statusStyle(token: ReturnType<typeof verdictStatus>) {
  const cssVar = STATUS_CSS_VAR[token];
  return cssVar ? { color: cssVar } : undefined;
}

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
      <main>
        <p>
          <Link href="/samples/">← all samples</Link>
        </p>

        <IllustrativeStamp envelope={envelope} />

        <h1>{envelope.target}</h1>

        <section aria-labelledby="verdict-heading">
          <h2 id="verdict-heading">Verdict</h2>
          <p data-testid="sealed-verdict">
            <strong style={statusStyle(verdictStatus(verdict.verdict))}>
              {verdict.verdict}
            </strong>{" "}
            · profile {envelope.profile} ·{" "}
            {verdict.ranked ? "ranked" : `unranked${verdict.reason ? ` (${verdict.reason})` : ""}`} ·
            confidence {verdict.confidence} · basis {verdict.basis}
            {verdict.reason && verdict.ranked ? ` · ${verdict.reason}` : ""}
          </p>
        </section>

        <section aria-labelledby="grades-heading">
          <h2 id="grades-heading">Grades</h2>
          <dl className="grades">
            <dt>SEC-11 exposure</dt>
            <dd data-testid="sealed-sec11">
              {grades.sec11Exposure === null ? "not graded" : `${grades.sec11Exposure}/3`}
            </dd>
            <dt>SEC-12 strength</dt>
            <dd data-testid="sealed-sec12">
              red {grades.sec12Strength.red} · yellow {grades.sec12Strength.yellow} ·{" "}
              {grades.sec12Strength.grade === null
                ? "grade not raised"
                : `grade ${grades.sec12Strength.grade}/3`}
            </dd>
            <dt>SEC-13 agility</dt>
            <dd data-testid="sealed-sec13">
              {grades.sec13Agility === null ? "not graded" : `${grades.sec13Agility}/3`}
            </dd>
          </dl>
        </section>

        <section aria-labelledby="inventory-heading">
          <h2 id="inventory-heading">
            Cryptographic inventory ({envelope.inventory.length})
          </h2>
          {envelope.inventory.length === 0 ? (
            <p>
              None found in scanned source. An empty inventory is not evidence
              that no cryptography is used.
            </p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Algorithm</th>
                  <th>Family</th>
                  <th>Status</th>
                  <th>Quantum-vulnerable</th>
                </tr>
              </thead>
              <tbody>
                {envelope.inventory.map((entry, index) => (
                  <tr key={`${entry.algorithm}-${index}`}>
                    <td>{entry.algorithm}</td>
                    <td>{entry.family}</td>
                    <td>
                      {entry.status
                        ? `${entry.status.status} (${entry.status.citation.document})`
                        : "no status row"}
                    </td>
                    <td>{entry.quantumVulnerable ? "yes" : "no"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section aria-labelledby="findings-heading">
          <h2 id="findings-heading">Findings ({envelope.findings.length})</h2>
          {envelope.findings.length === 0 ? (
            <p>No findings raised under this profile.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Severity</th>
                  <th>Rule</th>
                  <th>Algorithm</th>
                  <th>Location</th>
                  <th>Path class</th>
                  <th>Basis</th>
                </tr>
              </thead>
              <tbody>
                {envelope.findings.map((finding) => (
                  <tr key={finding.id}>
                    <td>
                      {finding.severity ? (
                        <span style={statusStyle(severityStatus(finding.severity))}>
                          {finding.severity}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>{finding.rule}</td>
                    <td>{finding.algorithm}</td>
                    <td>
                      {finding.file}:{finding.line}
                    </td>
                    <td>{finding.pathClass.value}</td>
                    <td>{finding.basis}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section aria-labelledby="agility-heading">
          <h2 id="agility-heading">Agility</h2>
          <dl>
            <dt>Call-site files</dt>
            <dd data-testid="sealed-agility">
              {envelope.agility.callSiteFiles} ({envelope.agility.coreCallSiteFiles} core)
            </dd>
            <dt>CBOM present</dt>
            <dd>{envelope.agility.cbomPresent ? "yes" : "no"}</dd>
          </dl>
        </section>

        <section aria-labelledby="coverage-heading">
          <h2 id="coverage-heading">Coverage</h2>
          <p data-testid="sealed-coverage">
            {coverage.filesScanned}/{coverage.filesTotal} files scanned
            {coverage.scopeLimited ? " · scope limited" : ""}
          </p>
          <p>
            Detected languages:{" "}
            {coverage.detectedLanguages.length > 0
              ? coverage.detectedLanguages.map((l) => `${l.language} (${l.fileCount})`).join(", ")
              : "none"}
          </p>
          <p>
            Uncovered languages:{" "}
            {coverage.uncoveredLanguages.length > 0
              ? coverage.uncoveredLanguages.map((l) => `${l.language} (${l.fileCount})`).join(", ")
              : "none"}
          </p>
          <p>
            Not examined: {coverage.notExamined.join("; ")}
          </p>
        </section>

        <section aria-labelledby="provenance-heading">
          <h2 id="provenance-heading">Provenance</h2>
          <dl data-testid="sealed-provenance">
            <dt>Scanner</dt>
            <dd>
              {envelope.tool.name} {envelope.tool.version}
            </dd>
            <dt>Scan time</dt>
            <dd>{envelope.scanTime}</dd>
            <dt>Target</dt>
            <dd>{envelope.target}</dd>
            <dt>Profile</dt>
            <dd>{envelope.profile}</dd>
          </dl>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
