import type { Metadata } from "next";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Outputs — PQC Grade",
  description:
    "What one PQC Grade scan writes: JSON, Markdown and HTML reports, a CycloneDX 1.6 CBOM, a badge, and a local CI workflow snippet.",
};

const SECTION_HEADING = "text-xl font-semibold tracking-tight text-ink-950";
const CARD = "rounded-card border border-ink-200 bg-white p-5";
const PRE =
  "mt-3 overflow-x-auto rounded-card border border-ink-200 bg-ink-50 p-3 font-mono text-xs leading-relaxed text-ink-800";

const CI_SNIPPET = `- name: PQC Grade scan
  run: npx pqcgrade scan . --out-dir pqcgrade-out --html pqcgrade-out/report.html --md pqcgrade-out/report.md --cbom pqcgrade-out/cbom.json

- name: Upload PQC Grade reports
  uses: actions/upload-artifact@v4
  with:
    name: pqcgrade-reports
    path: pqcgrade-out/`;

export default function Outputs() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-report px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="max-w-prose">
          <p className="font-mono text-xs font-medium uppercase tracking-widest text-accent-700">
            Reference
          </p>
          <h1 className="mt-2">Outputs</h1>
          <p className="mt-4 leading-relaxed text-ink-600">
            One scan produces one result. The report formats render the
            findings the selected profile raises, and every output carries
            coverage and measured-versus-estimated statements.
          </p>
        </div>

        <section className="mt-10" aria-labelledby="json-heading">
          <h2 id="json-heading" className={SECTION_HEADING}>
            JSON report
          </h2>
          <div className={`${CARD} mt-4 text-sm leading-relaxed text-ink-600`}>
            <p>
              <code className="font-mono text-ink-900">pqcgrade scan &lt;path&gt;</code>{" "}
              always writes{" "}
              <code className="font-mono text-ink-900">report.json</code> to the
              output directory. It validates against the published result
              schema and is byte-identical for identical input and options.
            </p>
            <p className="mt-2">
              The JSON carries the tool and scan provenance, standards data
              version and snapshot, coverage and not-examined surfaces,
              deterministically ordered findings with citations, suppressed
              matches, hybrid credits, per-algorithm inventory, detected
              libraries, agility, grades, verdict, and the optional estimated
              score.
            </p>
          </div>
        </section>

        <section className="mt-10" aria-labelledby="formats-heading">
          <h2 id="formats-heading" className={SECTION_HEADING}>
            Markdown and HTML reports
          </h2>
          <div className={`${CARD} mt-4 text-sm leading-relaxed text-ink-600`}>
            <p>
              Both render the same content in the same order: verdict with
              profile and reason (and the optional estimated score), coverage
              and not-examined surfaces, inventory with per-algorithm status
              and citation, findings ordered Red then Yellow then
              quantum-vulnerable then PQC with file, line, rule id, path class,
              basis and citation, suppressed matches and hybrid credits,
              agility details, and measured and estimated statements.
            </p>
            <pre className={PRE}>{`pqcgrade scan . \\
  --out-dir pqcgrade-out \\
  --md pqcgrade-out/report.md \\
  --html pqcgrade-out/report.html`}</pre>
          </div>
        </section>

        <section className="mt-10" aria-labelledby="cbom-heading">
          <h2 id="cbom-heading" className={SECTION_HEADING}>
            CycloneDX 1.6 CBOM
          </h2>
          <div className={`${CARD} mt-4 text-sm leading-relaxed text-ink-600`}>
            <p>
              <code className="font-mono text-ink-900">--cbom &lt;path&gt;</code>{" "}
              writes a CycloneDX 1.6 JSON bill of materials: one cryptographic
              asset per algorithm, parameter set and use, with every
              occurrence at file and line, committed keys and certificates by
              algorithm and size only, TLS/SSH and IaC protocol assets, and
              detected crypto libraries. The CBOM is profile-independent and
              deterministic; it documents the complete detection record.
            </p>
            <pre className={PRE}>{`pqcgrade scan . --out-dir pqcgrade-out --cbom pqcgrade-out/cbom.json`}</pre>
          </div>
        </section>

        <section className="mt-10" aria-labelledby="badge-heading">
          <h2 id="badge-heading" className={SECTION_HEADING}>
            Badge
          </h2>
          <div className={`${CARD} mt-4 text-sm leading-relaxed text-ink-600`}>
            <p>
              <code className="font-mono text-ink-900">--badge &lt;path&gt;</code>{" "}
              writes a self-contained SVG stating the verdict, profile, scan
              month, and coverage. It refuses{" "}
              <code className="font-mono text-ink-900">insufficient-data</code>,
              never states{" "}
              <code className="font-mono text-ink-900">quantum-safe</code>{" "}
              unless the verdict is quantum-safe, and uses no third-party name,
              logo or link.
            </p>
            <pre className={PRE}>{`pqcgrade scan . --out-dir pqcgrade-out --badge pqcgrade-out/badge.svg`}</pre>
          </div>
        </section>

        <section className="mt-10" aria-labelledby="ci-heading">
          <h2 id="ci-heading" className={SECTION_HEADING}>
            Local CI workflow
          </h2>
          <div className={`${CARD} mt-4 text-sm leading-relaxed text-ink-600`}>
            <p>
              The scanner runs offline in a pipeline the same way it runs
              locally. This snippet runs the scan and uploads the reports as a
              workflow artifact; no site route triggers a scan.
            </p>
            <pre className={PRE}>{CI_SNIPPET}</pre>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
