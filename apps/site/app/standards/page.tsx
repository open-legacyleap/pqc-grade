import type { Metadata } from "next";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { StatusChip } from "@/components/ui/status-chip";
import {
  editionAnchor,
  getStandardsData,
  statusAnchor,
  type StandardsCitation,
} from "@/lib/standards";
import { severityStatus } from "@/lib/status";

export const metadata: Metadata = {
  title: "Standards — PQC Grade",
  description:
    "The pinned standards editions PQC Grade cites, their verification state, algorithm status tables, strength rules, and the PQC snapshot.",
};

const SECTION_HEADING = "text-xl font-semibold tracking-tight text-ink-950";
const TH =
  "whitespace-nowrap px-4 py-2.5 text-left font-mono text-xs font-medium uppercase tracking-wide text-ink-500";
const TD = "border-t border-ink-200 px-4 py-2.5 align-top text-ink-700";

function CitationCell({ citation }: { citation: StandardsCitation }) {
  return (
    <span className="text-xs text-ink-600">
      {citation.document} · {citation.section} · {citation.edition} ·
      retrieved {citation.retrieved}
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

export default function Standards() {
  const data = getStandardsData();
  const unverified = data.editions.filter((e) => e.verification !== "verified");
  const profiles = [data.profiles.nist, data.profiles.cnsa2] as const;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-report px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="max-w-prose">
          <p className="font-mono text-xs font-medium uppercase tracking-widest text-accent-700">
            Reference
          </p>
          <h1 className="mt-2">Standards</h1>
          <p className="mt-4 leading-relaxed text-ink-600">
            Every algorithm status row and strength rule cites a document,
            section, edition, and retrieval date. Pinned standards data
            version: <code className="font-mono text-ink-900">{data.version}</code>.
          </p>
          {unverified.length > 0 ? (
            <p className="mt-4 rounded-card border border-ink-200 bg-ink-50/60 p-4 text-sm leading-relaxed text-ink-700">
              <StatusChip token="neutral">unverified</StatusChip>{" "}
              {unverified.length === 1
                ? `One pinned edition is not yet verified against its primary source: ${unverified[0].title} (${unverified[0].edition}).`
                : `${unverified.length} pinned editions are not yet verified against their primary sources.`}{" "}
              It is disclosed as unverified and the release gate blocks release
              until its primary source is checked.
            </p>
          ) : (
            <p className="mt-4 rounded-card border border-ink-200 bg-ink-50/60 p-4 text-sm leading-relaxed text-ink-700">
              <StatusChip token="success">verified</StatusChip> All{" "}
              {data.editions.length} pinned editions are verified against their
              primary sources.
            </p>
          )}
        </div>

        <section className="mt-10" aria-labelledby="editions-heading">
          <h2 id="editions-heading" className={SECTION_HEADING}>
            Pinned editions ({data.editions.length})
          </h2>
          <div className="mt-4 overflow-x-auto rounded-card border border-ink-200 bg-white">
            <table className="w-full min-w-[56rem] border-collapse text-left text-sm">
              <thead className="bg-ink-50">
                <tr>
                  <th className={TH}>Document</th>
                  <th className={TH}>Edition</th>
                  <th className={TH}>Verification</th>
                  <th className={TH}>Retrieved</th>
                </tr>
              </thead>
              <tbody>
                {data.editions.map((edition) => (
                  <tr key={edition.id} id={editionAnchor(edition.id)}>
                    <td className={`${TD} font-mono text-ink-900`}>
                      {edition.url ? (
                        <a
                          href={edition.url}
                          className="text-accent-700 hover:underline"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {edition.title}
                        </a>
                      ) : (
                        edition.title
                      )}
                    </td>
                    <td className={TD}>{edition.edition}</td>
                    <td className={TD}>
                      <StatusChip
                        token={
                          edition.verification === "verified"
                            ? "neutral"
                            : "neutral"
                        }
                      >
                        {edition.verification}
                      </StatusChip>
                    </td>
                    <td className={`${TD} font-mono text-xs`}>
                      {edition.retrieved}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {profiles.map((profile) => (
          <section
            key={profile.profile}
            className="mt-10"
            aria-labelledby={`profile-${profile.profile}`}
          >
            <h2 id={`profile-${profile.profile}`} className={SECTION_HEADING}>
              Algorithm status —{" "}
              <code className="font-mono text-accent-700">
                {profile.profile}
              </code>{" "}
              profile ({profile.rows.length})
            </h2>
            <p className="mt-3 max-w-prose text-sm leading-relaxed text-ink-600">
              {profile.description}
            </p>
            {profile.category5 ? (
              <div className="mt-4 rounded-card border border-ink-200 bg-ink-50/60 p-4 text-sm text-ink-700">
                <p className="font-mono text-xs uppercase tracking-wide text-ink-500">
                  Category 5 parameter sets
                </p>
                <p className="mt-2 font-mono text-ink-900">
                  {profile.category5.parameterSets.join(" · ")}
                </p>
                <p className="mt-2 text-xs text-ink-600">
                  {profile.category5.description}
                </p>
                <p className="mt-2">
                  <CitationCell citation={profile.category5.citation} />
                </p>
              </div>
            ) : null}
            <div className="mt-4 overflow-x-auto rounded-card border border-ink-200 bg-white">
              <table className="w-full min-w-[60rem] border-collapse text-left text-sm">
                <thead className="bg-ink-50">
                  <tr>
                    <th className={TH}>Algorithm</th>
                    <th className={TH}>Family</th>
                    <th className={TH}>Quantum-vulnerable</th>
                    <th className={TH}>Status</th>
                    <th className={TH}>Citation</th>
                  </tr>
                </thead>
                <tbody>
                  {profile.rows.map((row) => (
                    <tr
                      key={`${profile.profile}-${row.algorithm}`}
                      id={statusAnchor(profile.profile, row.algorithm)}
                    >
                      <td className={`${TD} font-mono text-ink-900`}>
                        {row.algorithm}
                      </td>
                      <td className={TD}>{row.family}</td>
                      <td className={TD}>
                        {row.quantumVulnerable ? "yes" : "no"}
                      </td>
                      <td className={TD}>{row.status}</td>
                      <td className={TD}>
                        <CitationCell citation={row.citation} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}

        <section className="mt-10" aria-labelledby="strength-heading">
          <h2 id="strength-heading" className={SECTION_HEADING}>
            Strength rules ({data.strengthRules.length})
          </h2>
          <div className="mt-4 overflow-x-auto rounded-card border border-ink-200 bg-white">
            <table className="w-full min-w-[56rem] border-collapse text-left text-sm">
              <thead className="bg-ink-50">
                <tr>
                  <th className={TH}>Severity</th>
                  <th className={TH}>Rule</th>
                  <th className={TH}>Algorithms</th>
                  <th className={TH}>Profiles</th>
                  <th className={TH}>Note</th>
                  <th className={TH}>Citation</th>
                </tr>
              </thead>
              <tbody>
                {data.strengthRules.map((rule) => (
                  <tr key={rule.id}>
                    <td className={TD}>
                      <StatusChip
                        token={severityStatus(
                          rule.severity === "red" ? "red" : "yellow",
                        )}
                      >
                        {rule.severity}
                      </StatusChip>
                    </td>
                    <td className={`${TD} font-mono text-ink-900`}>
                      {rule.id}
                      <span className="block text-xs text-ink-500">
                        {rule.weakness}
                      </span>
                    </td>
                    <td className={`${TD} font-mono text-xs`}>
                      {rule.algorithms.join(", ")}
                    </td>
                    <td className={`${TD} font-mono text-xs`}>
                      {rule.profiles.join(", ")}
                    </td>
                    <td className={TD}>{rule.note}</td>
                    <td className={TD}>
                      <CitationCell citation={rule.citation} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-10" aria-labelledby="snapshot-heading">
          <h2 id="snapshot-heading" className={SECTION_HEADING}>
            PQC snapshot
          </h2>
          <dl className="mt-4 grid grid-cols-1 gap-4 rounded-card border border-ink-200 bg-white p-5 text-sm sm:grid-cols-3">
            <div>
              <dt className="font-mono text-xs uppercase tracking-wide text-ink-500">
                Version
              </dt>
              <dd className="mt-1 font-mono break-all text-ink-900">
                {data.snapshot.version}
              </dd>
            </div>
            <div>
              <dt className="font-mono text-xs uppercase tracking-wide text-ink-500">
                Data date
              </dt>
              <dd className="mt-1 font-mono text-ink-900">
                {data.snapshot.dataDate}
              </dd>
            </div>
            <div>
              <dt className="font-mono text-xs uppercase tracking-wide text-ink-500">
                Staleness
              </dt>
              <dd className="mt-1 text-ink-900">
                {data.snapshot.stale
                  ? "stale (older than 180 days)"
                  : "current (not older than 180 days)"}
              </dd>
            </div>
          </dl>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
