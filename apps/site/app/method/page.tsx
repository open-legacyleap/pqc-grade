import type { Metadata } from "next";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { StatusChip } from "@/components/ui/status-chip";
import { VERDICTS, verdictStatus } from "@/lib/status";

export const metadata: Metadata = {
  title: "Method — PQC Grade",
  description:
    "How PQC Grade grades: profiles, standards, the SEC-11/SEC-12/SEC-13 indicators, and the measured-versus-estimated distinction.",
};

const SECTION_HEADING = "text-xl font-semibold tracking-tight text-ink-950";
const CARD = "rounded-card border border-ink-200 bg-white p-5";

// Method route (change pqcgrade-web-site, task 2.6;
// restyle-site-tailwind, design D6): the grading model — profiles and their
// verdict dependencies, the standards each cites, the three indicators, and
// the measured-versus-estimated distinction.
export default function Method() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-report px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="max-w-prose">
          <p className="font-mono text-xs font-medium uppercase tracking-widest text-accent-700">
            Grading model
          </p>
          <h1 className="mt-2">Method</h1>
          <p className="mt-4 leading-relaxed text-ink-600">
            PQC Grade is a static scanner: target code is never executed,
            imported, built or installed. One scan produces three indicators
            and one verdict, and every output states what was measured, what
            was estimated, and what was not scanned.
          </p>
        </div>

        <section className="mt-10 max-w-3xl">
          <h2 className={SECTION_HEADING}>Profiles</h2>
          <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className={CARD}>
              <dt>
                <code className="font-mono text-sm font-semibold text-accent-700">
                  nist
                </code>{" "}
                <span className="text-sm text-ink-500">(default)</span>
              </dt>
              <dd className="mt-2 text-sm leading-relaxed text-ink-600">
                The verdict depends on exposure (SEC-11) and agility (SEC-13).
                Standards: NIST IR 8547, FIPS 203/204/205, SP 800-208.
              </dd>
            </div>
            <div className={CARD}>
              <dt>
                <code className="font-mono text-sm font-semibold text-accent-700">
                  cnsa2
                </code>
              </dt>
              <dd className="mt-2 text-sm leading-relaxed text-ink-600">
                The verdict also depends on the SEC-12 strength grade, and a
                PQC use counts as standard only with a visible Category 5
                parameter set (ML-KEM-1024, ML-DSA-87, or 256-bit LMS/XMSS).
              </dd>
            </div>
          </dl>
        </section>

        <section className="mt-10 max-w-3xl">
          <h2 className={SECTION_HEADING}>Indicators</h2>
          <dl className="mt-4 grid grid-cols-1 gap-4">
            <div className={CARD}>
              <dt className="font-semibold text-ink-950">
                <span className="font-mono text-sm text-accent-700">
                  SEC-11
                </span>{" "}
                — quantum-vulnerable asymmetric crypto
              </dt>
              <dd className="mt-2 text-sm leading-relaxed text-ink-600">
                RSA, ECDSA, ECDH, DH, DSA, Ed25519, X25519, Ed448, X448 and EC
                on core and non-core paths, plus PQC and hybrid use. Exposure
                grade 0–3.
              </dd>
            </div>
            <div className={CARD}>
              <dt className="font-semibold text-ink-950">
                <span className="font-mono text-sm text-accent-700">
                  SEC-12
                </span>{" "}
                — weak and legacy primitives
              </dt>
              <dd className="mt-2 text-sm leading-relaxed text-ink-600">
                Red: MD5/SHA-1 in a security context, DES, 3DES, RC4, ECB, RSA
                below 2048 bits, static IVs. Yellow (CNSA 2.0 profile):
                AES-128, SHA-256 in signatures or KDFs, P-256.
              </dd>
            </div>
            <div className={CARD}>
              <dt className="font-semibold text-ink-950">
                <span className="font-mono text-sm text-accent-700">
                  SEC-13
                </span>{" "}
                — crypto agility and PQC readiness
              </dt>
              <dd className="mt-2 text-sm leading-relaxed text-ink-600">
                Call-site centralization, configuration-selected algorithms,
                library PQC paths, CBOM presence.
              </dd>
            </div>
          </dl>
          <div className="mt-6">
            <p className="text-sm font-medium text-ink-900">Verdicts:</p>
            <ul className="mt-2 flex list-none flex-wrap gap-2 p-0">
              {VERDICTS.map((verdict) => (
                <li key={verdict}>
                  <StatusChip token={verdictStatus(verdict)}>
                    {verdict}
                  </StatusChip>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mt-10 max-w-prose">
          <h2 className={SECTION_HEADING}>Measured and estimated</h2>
          <p className="mt-4 leading-relaxed text-ink-600">
            Measured results come from parsed structures; estimated results
            come from pattern matches. The verdict, grades and agility are
            marked estimated unless derived solely from measured facts. Source
            languages without rules are detected by extension and reported as
            uncovered, never silently ignored. An empty inventory is not
            evidence that no cryptography is used — “no crypto” is worded as
            “none found in scanned source”.
          </p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
