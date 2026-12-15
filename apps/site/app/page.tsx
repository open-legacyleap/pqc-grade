import Link from "next/link";

import { Button, Tag } from "@carbon/react";

import { IllustrativeStamp } from "@/components/illustrative-stamp";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getSamples } from "@/lib/samples";
import { SITE_BASE_PATH } from "@/lib/base-path";
import { STATUS_CSS_VAR, verdictStatus } from "@/lib/status";

// Marketing route (change pqcgrade-web-site, task 2.5): the local
// install-and-scan command is the primary call to action; the coverage
// statement and the privacy/no-network guarantee sit in the hero with it.
// The report teaser is the sample gallery, labelled illustrative. No
// repository input and no scan surface exist on the site (web-site spec).
export default function Home() {
  const samples = getSamples();
  const teaser = samples[0];
  return (
    <>
      <SiteHeader />
      <main>
        <section className="hero">
          <h1>How post-quantum ready is your codebase?</h1>
          <p className="hero-lede">
            PQC Grade is a static, offline scanner. Point it at a repository
            and it inventories the cryptography, states a readiness verdict
            with evidence, and says plainly what was measured, what was
            estimated, and what was not scanned.
          </p>
          <div className="hero-cta">
            <pre className="hero-command">
              <code>npx pqcgrade scan . --out-dir pqcgrade-out</code>
            </pre>
            <p className="hero-requirements">Node.js 20 or later.</p>
          </div>
          <ul className="hero-assurances">
            <li>
              <strong>Local-first.</strong> The scan runs on your machine,
              makes no network requests, and your code never leaves the
              building.
            </li>
            <li>
              <strong>Coverage is part of the claim.</strong> Source
              cryptography is inventoried and graded SEC-11, SEC-12 and
              SEC-13. Runtime TLS negotiation, compiled binaries, and
              transitive dependency code are not examined — and every report
              discloses exactly that.
            </li>
          </ul>
          <p>
            {/* Carbon renders a raw anchor: next/link's basePath is not
                applied, so prefix it from the single deployment value. */}
            <Button href={`${SITE_BASE_PATH}/samples/`} kind="secondary" size="sm">
              See illustrative sample reports
            </Button>
          </p>
        </section>

        {teaser ? (
          <section className="teaser" aria-labelledby="teaser-heading">
            <h2 id="teaser-heading">Illustrative sample</h2>
            <IllustrativeStamp envelope={teaser.envelope} />
            <p>
              <strong
                style={
                  STATUS_CSS_VAR[verdictStatus(teaser.envelope.verdict.verdict)]
                    ? { color: STATUS_CSS_VAR[verdictStatus(teaser.envelope.verdict.verdict)] }
                    : undefined
                }
              >
                {teaser.envelope.verdict.verdict}
              </strong>{" "}
              · profile {teaser.envelope.profile} ·{" "}
              {teaser.envelope.coverage.filesScanned}/{teaser.envelope.coverage.filesTotal} files
              scanned
            </p>
            <p>
              <Link href={`/samples/${teaser.slug}/`}>
                View the full sample report
              </Link>
            </p>
          </section>
        ) : null}

        <section className="features">
          <h2>What one scan produces</h2>
          <ul>
            <li>
              <Tag type="red">SEC-11</Tag> quantum-vulnerable asymmetric
              crypto, with exposure grade and standards citation.
            </li>
            <li>
              <Tag type="warm-gray">SEC-12</Tag> weak and legacy primitives,
              red and yellow under the selected profile.
            </li>
            <li>
              <Tag type="cool-gray">SEC-13</Tag> crypto agility and PQC
              readiness: centralization, configuration, library PQC paths.
            </li>
          </ul>
          <p>
            Outputs: a verdict with JSON, Markdown and HTML reports, a
            CycloneDX 1.6 CBOM, and a badge — each carrying coverage and
            basis statements.
          </p>
          <p>
            <Link href="/method/">Read the method</Link> — profiles,
            standards, and the measured-versus-estimated distinction.
          </p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
