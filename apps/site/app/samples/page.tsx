import type { Metadata } from "next";
import Link from "next/link";

import { IllustrativeStamp } from "@/components/illustrative-stamp";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { StatusChip } from "@/components/ui/status-chip";
import { getSamples } from "@/lib/samples";
import { verdictStatus } from "@/lib/status";

export const metadata: Metadata = {
  title: "Illustrative samples — PQC Grade",
  description:
    "Sealed PQC Grade scan reports, labelled illustrative: real scans of committed targets, rendered verbatim.",
};

// The sample gallery (change pqcgrade-web-site, task 3.3;
// restyle-site-tailwind, design D6): every committed sealed envelope, with
// the illustrative label before any score or verdict on each row. The set
// grows by adding a file under apps/site/samples/.
export default function Samples() {
  const samples = getSamples();
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-report px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="max-w-prose">
          <p className="font-mono text-xs font-medium uppercase tracking-widest text-accent-700">
            Committed sample reports
          </p>
          <h1 className="mt-2">Illustrative samples</h1>
          <p className="mt-4 leading-relaxed text-ink-600">
            Sealed scan reports produced by real runs of the shipped scanner.
            Each is labelled illustrative: it describes the scanned target at
            one commit, not a verdict on the project and not a customer scan.
            The site renders the sealed result verbatim — nothing is
            recomputed.
          </p>
        </div>
        <ul className="sample-gallery mt-8 grid list-none grid-cols-1 gap-5 p-0 lg:grid-cols-2">
          {samples.map((sample) => {
            const { envelope } = sample;
            const verdictText = envelope.verdict.ranked
              ? envelope.verdict.verdict
              : `verdict withheld (${envelope.verdict.reason ?? "unranked"})`;
            return (
              <li
                key={sample.slug}
                className="sample-row min-w-0 rounded-card border border-ink-200 bg-white p-5 sm:p-6"
              >
                <IllustrativeStamp envelope={envelope} />
                <h2 className="mt-4 break-all text-xl">
                  <Link
                    href={`/samples/${sample.slug}/`}
                    className="text-ink-950 hover:text-accent-700 hover:underline"
                  >
                    {envelope.target}
                  </Link>
                </h2>
                <p className="sample-row-summary mt-3 flex flex-wrap items-center gap-x-2 gap-y-2 text-sm text-ink-600">
                  <span
                    className="sample-verdict inline-flex flex-wrap items-center gap-2"
                    data-testid="sample-verdict"
                  >
                    <span>Verdict:</span>
                    <StatusChip
                      token={verdictStatus(envelope.verdict.verdict)}
                    >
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
              </li>
            );
          })}
        </ul>
      </main>
      <SiteFooter />
    </>
  );
}
