import type { Metadata } from "next";
import Link from "next/link";

import { IllustrativeStamp } from "@/components/illustrative-stamp";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getSamples } from "@/lib/samples";

export const metadata: Metadata = {
  title: "Illustrative samples — PQC Grade",
  description:
    "Sealed PQC Grade scan reports, labelled illustrative: real scans of committed targets, rendered verbatim.",
};

// The sample gallery (change pqcgrade-web-site, task 3.3): every committed
// sealed envelope, with the illustrative label before any score or verdict
// on each row. The set grows by adding a file under apps/site/samples/.
export default function Samples() {
  const samples = getSamples();
  return (
    <>
      <SiteHeader />
      <main>
        <h1>Illustrative samples</h1>
        <p>
          Sealed scan reports produced by real runs of the shipped scanner.
          Each is labelled illustrative: it describes the scanned target at
          one commit, not a verdict on the project and not a customer scan.
          The site renders the sealed result verbatim — nothing is
          recomputed.
        </p>
        <ul className="sample-gallery">
          {samples.map((sample) => {
            const { envelope } = sample;
            const verdictText = envelope.verdict.ranked
              ? envelope.verdict.verdict
              : `verdict withheld (${envelope.verdict.reason ?? "unranked"})`;
            return (
              <li key={sample.slug} className="sample-row">
                <IllustrativeStamp envelope={envelope} />
                <h2>
                  <Link href={`/samples/${sample.slug}/`}>{envelope.target}</Link>
                </h2>
                <p className="sample-row-summary">
                  <span className="sample-verdict" data-testid="sample-verdict">
                    Verdict: {verdictText}
                  </span>{" "}
                  · profile {envelope.profile} · coverage{" "}
                  {envelope.coverage.filesScanned}/{envelope.coverage.filesTotal} files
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
