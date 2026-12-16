import type { Metadata } from "next";
import Link from "next/link";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { StatusChip } from "@/components/ui/status-chip";
import { getStandardsData } from "@/lib/standards";
import { VERDICTS, verdictStatus } from "@/lib/status";

export const metadata: Metadata = {
  title: "Method — PQC Grade",
  description:
    "How PQC Grade grades: profiles, standards, the quantum exposure, primitive strength and crypto agility indicators, verdict derivation, scoring conventions, and the measured-versus-estimated distinction.",
};

const SECTION_HEADING = "text-xl font-semibold tracking-tight text-ink-950";
const CARD = "rounded-card border border-ink-200 bg-white p-5";
const TH =
  "whitespace-nowrap px-4 py-2.5 text-left font-mono text-xs font-medium uppercase tracking-wide text-ink-500";
const TD = "border-t border-ink-200 px-4 py-2.5 align-top text-ink-700";

const EXPOSURE_GRADES = [
  ["3", "none counted and the walk complete"],
  ["2", "none on core paths, or none counted with an incomplete walk"],
  ["1", "core-path use with PQC or hybrid adoption"],
  ["0", "core-path use with no PQC adoption"],
] as const;

const STRENGTH_GRADES = [
  ["1", "a Yellow finding or below-Category-5 PQC use on a core path"],
  ["2", "such findings outside core paths only"],
  ["3", "none"],
] as const;

const AGILITY_GRADES = [
  [
    "3",
    "at most three call-site files, algorithms configuration-selected, and every detected library PQC-ready",
  ],
  [
    "0",
    "more than five call-site files, at least one core, and a detected library with PQC path none or unknown",
  ],
  ["1–2", "middle cases, by how many readiness signals are present"],
] as const;

const VERDICT_DERIVATION = [
  [
    "insufficient-data",
    "either exposure or agility could not be graded, or every detected language is uncovered.",
  ],
  [
    "no-crypto-in-source",
    "no classical asymmetric use and no PQC use, and no CNSA 2.0 strength gap; worded as “none found in scanned source”. Under CNSA 2.0 a strength gap makes this migration-owed instead.",
  ],
  [
    "in-transition",
    "PQC use exists and classical asymmetric use is still counted, or quantum-safe is withheld.",
  ],
  [
    "not-started",
    "no PQC use, exposure 0, and agility 1 or lower.",
  ],
  [
    "migration-owed",
    "no PQC use and the not-started condition does not hold.",
  ],
] as const;

const WITHHOLDING = [
  "exposure 3",
  "every PQC use is standard under the profile",
  "no strength gap under the profile",
  "coverage has no gaps: no scope limit and no uncovered detected language",
];

export default function Method() {
  const standards = getStandardsData();
  const unverifiedEditions = standards.editions.filter(
    (edition) => edition.verification !== "verified",
  );
  const scoring = standards.scoring;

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
          <p className="mt-3 text-sm text-ink-600">
            Reference:{" "}
            <Link href="/rules/" className="font-medium text-accent-700 hover:underline">
              detection rules
            </Link>{" "}
            and{" "}
            <Link href="/standards/" className="font-medium text-accent-700 hover:underline">
              cited standards
            </Link>
            .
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
                The verdict depends on exposure and agility. Standards: NIST IR
                8547, FIPS 203/204/205, SP 800-208. Strength findings are reported
                but do not join the verdict.
              </dd>
            </div>
            <div className={CARD}>
              <dt>
                <code className="font-mono text-sm font-semibold text-accent-700">
                  cnsa2
                </code>
              </dt>
              <dd className="mt-2 text-sm leading-relaxed text-ink-600">
                The verdict also depends on the strength grade, and a
                PQC use counts as standard only with a visible Category 5
                parameter set (ML-KEM-1024, ML-DSA-87, or 256-bit LMS/XMSS). A
                use with no visible parameter set is not assumed standard.
              </dd>
            </div>
          </dl>
          {unverifiedEditions.length > 0 ? (
            <p className="mt-4 rounded-card border border-ink-200 bg-ink-50/60 p-4 text-sm leading-relaxed text-ink-700">
              <StatusChip token="neutral">unverified</StatusChip> The CNSA 2.0
              advisory pin is unverified against its primary source (
              {unverifiedEditions.map((e) => e.edition).join("; ")}). The
              standards page discloses every unverified pin and the release gate
              blocks release until it is verified.
            </p>
          ) : (
            <div className="mt-4 rounded-card border border-ink-200 bg-ink-50/60 p-4 text-sm leading-relaxed text-ink-700">
              <p>
                <StatusChip token="success">verified</StatusChip> Pinned editions
                the profiles cite, as committed in the standards data:
              </p>
              <ul className="mt-2 space-y-1">
                {standards.editions.map((edition) => (
                  <li key={edition.id}>
                    {edition.title} · {edition.edition} · {edition.verification}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="mt-10" aria-labelledby="indicators-heading">
          <h2 id="indicators-heading" className={SECTION_HEADING}>
            Indicators
          </h2>
          <dl className="mt-4 grid max-w-3xl grid-cols-1 gap-4">
            <div className={CARD}>
              <dt className="font-semibold text-ink-950">
                <span className="font-mono text-sm text-accent-700">
                  Quantum exposure
                </span>{" "}
                — quantum-vulnerable asymmetric crypto
              </dt>
              <dd className="mt-2 text-sm leading-relaxed text-ink-600">
                RSA, ECDSA, ECDH, DH, DSA, Ed25519, X25519, Ed448, X448 and EC
                on core and non-core paths, plus PQC and hybrid use. Test,
                fixture, vendored and example findings are reported but never
                counted toward exposure.
              </dd>
              <dd className="mt-3 overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="bg-ink-50">
                    <tr>
                      <th className={TH}>Grade</th>
                      <th className={TH}>Meaning</th>
                    </tr>
                  </thead>
                  <tbody>
                    {EXPOSURE_GRADES.map(([grade, meaning]) => (
                      <tr key={grade}>
                        <td className={`${TD} font-mono text-ink-900`}>{grade}</td>
                        <td className={TD}>{meaning}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </dd>
            </div>
            <div className={CARD}>
              <dt className="font-semibold text-ink-950">
                <span className="font-mono text-sm text-accent-700">
                  Primitive strength
                </span>{" "}
                — weak and legacy primitives
              </dt>
              <dd className="mt-2 text-sm leading-relaxed text-ink-600">
                Red findings are reported under every profile: MD5 or SHA-1 in
                a security context, DES, 3DES, RC4, ECB mode, RSA below 2048
                bits, and static IVs. Yellow findings exist only under CNSA
                2.0: AES-128, SHA-256 in signatures or key derivation, and
                P-256; under NIST they appear in the inventory only.
              </dd>
              <dd className="mt-3 overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="bg-ink-50">
                    <tr>
                      <th className={TH}>Grade</th>
                      <th className={TH}>Meaning (CNSA 2.0 profile)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {STRENGTH_GRADES.map(([grade, meaning]) => (
                      <tr key={grade}>
                        <td className={`${TD} font-mono text-ink-900`}>{grade}</td>
                        <td className={TD}>{meaning}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </dd>
            </div>
            <div className={CARD}>
              <dt className="font-semibold text-ink-950">
                <span className="font-mono text-sm text-accent-700">
                  Crypto agility
                </span>{" "}
                — PQC readiness and migration effort
              </dt>
              <dd className="mt-2 text-sm leading-relaxed text-ink-600">
                Inputs: the number of files calling crypto primitives directly
                (and how many are core), whether algorithm identifiers are read
                from configuration, the PQC path of each detected crypto
                library, and CBOM presence. An unknown library is never ready.
              </dd>
              <dd className="mt-3 overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="bg-ink-50">
                    <tr>
                      <th className={TH}>Grade</th>
                      <th className={TH}>Rule</th>
                    </tr>
                  </thead>
                  <tbody>
                    {AGILITY_GRADES.map(([grade, meaning]) => (
                      <tr key={grade}>
                        <td className={`${TD} font-mono text-ink-900`}>{grade}</td>
                        <td className={TD}>{meaning}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </dd>
            </div>
          </dl>
        </section>

        <section className="mt-10 max-w-3xl" aria-labelledby="verdict-heading">
          <h2 id="verdict-heading" className={SECTION_HEADING}>
            Verdict derivation
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-600">
            Exactly one verdict is produced;{" "}
            <code className="font-mono text-ink-900">insufficient-data</code>{" "}
            takes precedence over all others. Ranked verdicts order{" "}
            <code className="font-mono text-ink-900">quantum-safe</code> &gt;{" "}
            <code className="font-mono text-ink-900">in-transition</code> &gt;{" "}
            <code className="font-mono text-ink-900">migration-owed</code> &gt;{" "}
            <code className="font-mono text-ink-900">not-started</code>;{" "}
            <code className="font-mono text-ink-900">no-crypto-in-source</code>{" "}
            and{" "}
            <code className="font-mono text-ink-900">insufficient-data</code>{" "}
            are unranked.
          </p>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-ink-600">
            {VERDICT_DERIVATION.map(([verdict, rule]) => (
              <li key={verdict}>
                <code className="font-mono text-ink-900">{verdict}</code> —{" "}
                {rule}
              </li>
            ))}
          </ol>
          <p className="mt-4 text-sm font-medium text-ink-900">
            quantum-safe is withheld unless all of:
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-ink-600">
            {WITHHOLDING.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="mt-3 text-sm leading-relaxed text-ink-600">
            The withheld reason is stated:{" "}
            <code className="font-mono text-ink-900">coverage-gap</code>,{" "}
            <code className="font-mono text-ink-900">non-standard-pqc</code>,{" "}
            <code className="font-mono text-ink-900">strength-gap</code>,{" "}
            <code className="font-mono text-ink-900">classical-remains</code>{" "}
            or{" "}
            <code className="font-mono text-ink-900">incomplete-walk</code>.
          </p>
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

        <section className="mt-10 max-w-3xl" aria-labelledby="scoring-heading">
          <h2 id="scoring-heading" className={SECTION_HEADING}>
            Optional estimated score
          </h2>
          <div className={`${CARD} mt-4 text-sm leading-relaxed text-ink-600`}>
            <p>
              Computed only when requested, and only for ranked verdicts. The
              score is the weighted mean of the profile&apos;s grades scaled to
              0–100, rounded half up, and is always labelled estimated — it
              never replaces the verdict as the headline.
            </p>
            <dl className="mt-4 grid gap-2 sm:grid-cols-[14rem_1fr] sm:gap-x-4">
              <dt className="text-ink-500">Weights</dt>
              <dd>
                Exposure {scoring.weights.exposure} · Strength{" "}
                {scoring.weights.strength} · Agility {scoring.weights.agility}.{" "}
                {scoring.weightsNote}
              </dd>
              <dt className="text-ink-500">
                Exposure-zero cap
              </dt>
              <dd>
                When exposure is 0 the score is capped at{" "}
                <strong className="font-semibold text-ink-900">
                  {scoring.scoreCapWhenExposureZero.constant}
                </strong>
                , below the high-readiness threshold of{" "}
                <strong className="font-semibold text-ink-900">
                  {scoring.highReadinessThreshold}
                </strong>
                . {scoring.scoreCapWhenExposureZero.rationale}
              </dd>
              <dt className="text-ink-500">High readiness</dt>
              <dd>{scoring.highReadinessRationale}</dd>
            </dl>
            <p className="mt-3">
              Confidence is low or medium only — never high. It is low unless
              every detected library resolved against the snapshot and no
              scope limit applies.
            </p>
          </div>
        </section>

        <section className="mt-10 max-w-3xl" aria-labelledby="examples-heading">
          <h2 id="examples-heading" className={SECTION_HEADING}>
            Worked examples
          </h2>
          <ul className="mt-4 space-y-2 text-sm leading-relaxed text-ink-600">
            <li>
              <strong className="font-semibold text-ink-900">E1</strong> — core
              RSA keygen, no PQC anywhere: exposure 0.
            </li>
            <li>
              <strong className="font-semibold text-ink-900">E2</strong> — core
              RSA + ML-KEM-768 (nist profile): exposure 1.
            </li>
            <li>
              <strong className="font-semibold text-ink-900">E3</strong> — RSA
              only under tests/: exposure 3.
            </li>
            <li>
              <strong className="font-semibold text-ink-900">E5</strong> —
              ML-KEM-1024 only, CNSA 2.0, full coverage, no strength gap:
              quantum-safe.
            </li>
            <li>
              <strong className="font-semibold text-ink-900">E6</strong> —
              ML-KEM-768 only, CNSA 2.0: below Category 5, so at most
              in-transition (reason includes strength-gap).
            </li>
            <li>
              <strong className="font-semibold text-ink-900">E10</strong> —
              exposure 0, agility 3 (nist): uncapped 50, capped to 40.
            </li>
            <li>
              <strong className="font-semibold text-ink-900">E11</strong> —
              every detected language uncovered: insufficient-data.
            </li>
            <li>
              <strong className="font-semibold text-ink-900">E13</strong> — 2
              call-site files, configuration-selected algorithms, every library
              ready: agility 3.
            </li>
          </ul>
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

        <section className="mt-10 max-w-prose" aria-labelledby="unexamined-heading">
          <h2 id="unexamined-heading" className={SECTION_HEADING}>
            Not examined
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-600">
            Every report lists the surfaces the scan never examines: runtime
            TLS negotiation, HSM- or CDN-terminated crypto, compiled binaries,
            transitive dependency code, database and message-queue stored data,
            browser and client-side crypto, and container and cloud provider
            configuration.
          </p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
