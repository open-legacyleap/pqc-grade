import type { Metadata } from "next";
import Link from "next/link";

import {
  IllustrativeMarker,
  IllustrativeNotice,
} from "@/components/illustrative-stamp";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { StatusChip } from "@/components/ui/status-chip";
import { getSamples, targetDisplayLabel } from "@/lib/samples";
import { verdictStatus } from "@/lib/status";

export const metadata: Metadata = {
  title: "Sample reports — PQC Grade",
  description:
    "Sealed PQC Grade scan reports: real scans of public repositories at recorded commits, rendered verbatim.",
};

// The sample gallery (change pqcgrade-web-site, task 3.3;
// restyle-site-tailwind, design D6; expand-site-reference-and-samples,
// design D5/D6; sample-gallery-illustrative-notice, design D1-D5): every
// committed sealed envelope, ordered by sealed scan time. The gallery
// presents more than one sample, so the illustrative statement is stated
// once above the grid and each row carries a compact marker before its
// verdict. The set grows by adding a file under apps/site/samples/.
export default function Samples() {
  const samples = getSamples();
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-report px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="sample-intro">
          <p className="font-mono text-xs font-medium uppercase tracking-widest text-accent-700">
            Committed sample reports
          </p>
          <h1 className="mt-2">Sample reports</h1>
          <p className="mt-4 leading-relaxed text-ink-600">
            Sealed scan reports produced by real runs of the shipped scanner.
            Each report describes a public repository at one commit, and the
            site renders the sealed result verbatim — nothing is recomputed.
          </p>
        </div>
        <IllustrativeNotice className="mt-6" />
        <ul className="sample-gallery mt-8 grid list-none grid-cols-1 gap-5 p-0 lg:grid-cols-2">
          {samples.map((sample) => {
            const { envelope, meta } = sample;
            const verdictText = envelope.verdict.ranked
              ? envelope.verdict.verdict
              : `verdict withheld (${envelope.verdict.reason ?? "unranked"})`;
            const languages = envelope.coverage.detectedLanguages
              .map((l) => `${l.language} (${l.fileCount})`)
              .join(", ");
            return (
              <li
                key={sample.slug}
                className="sample-row min-w-0 rounded-card border border-ink-200 bg-white p-5 sm:p-6"
              >
                <IllustrativeMarker />
                <h2 className="mt-1 break-all text-xl">
                  <Link
                    href={`/samples/${sample.slug}/`}
                    className="text-ink-950 hover:text-accent-700 hover:underline"
                  >
                    {targetDisplayLabel(sample)}
                  </Link>
                </h2>
                {meta?.repository && meta?.url ? (
                  <p className="sample-provenance mt-1 text-sm text-ink-600">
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
                    {" · sealed "}
                    <time dateTime={envelope.scanTime}>
                      {envelope.scanTime.slice(0, 10)}
                    </time>
                  </p>
                ) : meta?.repository && meta?.commit ? (
                  <p className="sample-provenance mt-1 text-sm text-ink-600">
                    {meta.repository} ·{" "}
                    <span className="font-mono text-xs">{meta.commit}</span>
                    {" · sealed "}
                    <time dateTime={envelope.scanTime}>
                      {envelope.scanTime.slice(0, 10)}
                    </time>
                  </p>
                ) : null}
                <p className="sample-row-summary mt-3 flex flex-wrap items-center gap-x-2 gap-y-2 text-sm text-ink-600">
                  <span
                    className="sample-verdict inline-flex flex-wrap items-center gap-2"
                    data-testid="sample-verdict"
                  >
                    <span>Verdict:</span>
                    <StatusChip token={verdictStatus(envelope.verdict.verdict)}>
                      {verdictText}
                    </StatusChip>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    profile{" "}
                    <code className="font-mono text-ink-900">
                      {envelope.profile}
                    </code>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    coverage{" "}
                    <span className="font-mono tabular-nums text-ink-900">
                      {envelope.coverage.filesScanned}/
                      {envelope.coverage.filesTotal}
                    </span>{" "}
                    files
                  </span>
                </p>
                <p
                  className="sample-row-detail mt-2 text-sm text-ink-600"
                  data-testid="sample-row-detail"
                >
                  red{" "}
                  <span className="font-mono tabular-nums text-ink-900">
                    {envelope.grades.strength.red}
                  </span>{" "}
                  · yellow{" "}
                  <span className="font-mono tabular-nums text-ink-900">
                    {envelope.grades.strength.yellow}
                  </span>{" "}
                  · languages{" "}
                  <span className="font-mono text-ink-900">
                    {languages || "none"}
                  </span>
                </p>
              </li>
            );
          })}
        </ul>
      </main>
      <SiteFooter />
    </>
  );
}
