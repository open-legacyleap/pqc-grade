import type { Metadata } from "next";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Method — PQC Grade",
  description:
    "How PQC Grade grades: profiles, standards, the SEC-11/SEC-12/SEC-13 indicators, and the measured-versus-estimated distinction.",
};

// Method route (change pqcgrade-web-site, task 2.6): the grading model —
// profiles and their verdict dependencies, the standards each cites, the
// three indicators, and the measured-versus-estimated distinction.
export default function Method() {
  return (
    <>
      <SiteHeader />
      <main>
        <h1>Method</h1>
        <p>
          PQC Grade is a static scanner: target code is never executed,
          imported, built or installed. One scan produces three indicators
          and one verdict, and every output states what was measured, what
          was estimated, and what was not scanned.
        </p>

        <section>
          <h2>Profiles</h2>
          <dl>
            <dt>
              <code>nist</code> (default)
            </dt>
            <dd>
              The verdict depends on exposure (SEC-11) and agility (SEC-13).
              Standards: NIST IR 8547, FIPS 203/204/205, SP 800-208.
            </dd>
            <dt>
              <code>cnsa2</code>
            </dt>
            <dd>
              The verdict also depends on the SEC-12 strength grade, and a
              PQC use counts as standard only with a visible Category 5
              parameter set (ML-KEM-1024, ML-DSA-87, or 256-bit LMS/XMSS).
            </dd>
          </dl>
        </section>

        <section>
          <h2>Indicators</h2>
          <dl>
            <dt>SEC-11 — quantum-vulnerable asymmetric crypto</dt>
            <dd>
              RSA, ECDSA, ECDH, DH, DSA, Ed25519, X25519, Ed448, X448 and EC
              on core and non-core paths, plus PQC and hybrid use. Exposure
              grade 0–3.
            </dd>
            <dt>SEC-12 — weak and legacy primitives</dt>
            <dd>
              Red: MD5/SHA-1 in a security context, DES, 3DES, RC4, ECB, RSA
              below 2048 bits, static IVs. Yellow (CNSA 2.0 profile):
              AES-128, SHA-256 in signatures or KDFs, P-256.
            </dd>
            <dt>SEC-13 — crypto agility and PQC readiness</dt>
            <dd>
              Call-site centralization, configuration-selected algorithms,
              library PQC paths, CBOM presence.
            </dd>
          </dl>
          <p>
            Verdicts: <code>quantum-safe</code>, <code>in-transition</code>,{" "}
            <code>migration-owed</code>, <code>not-started</code>, plus the
            unranked <code>no-crypto-in-source</code> and{" "}
            <code>insufficient-data</code>.
          </p>
        </section>

        <section>
          <h2>Measured and estimated</h2>
          <p>
            Measured results come from parsed structures; estimated results
            come from pattern matches. The verdict, grades and agility are
            marked estimated unless derived solely from measured facts.
            Source languages without rules are detected by extension and
            reported as uncovered, never silently ignored. An empty inventory
            is not evidence that no cryptography is used — “no crypto” is
            worded as “none found in scanned source”.
          </p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
