import type { Metadata } from "next";
import Link from "next/link";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { StatusChip } from "@/components/ui/status-chip";
import { getRulesData, ruleAnchor } from "@/lib/rules";
import { editionIdForDocument, editionAnchor } from "@/lib/standards";
import { severityStatus } from "@/lib/status";

export const metadata: Metadata = {
  title: "Rules — PQC Grade",
  description:
    "The detection and inventory rules PQC Grade ships, their surfaces and citations, and the language coverage matrix.",
};

const SECTION_HEADING = "text-xl font-semibold tracking-tight text-ink-950";
const TH =
  "whitespace-nowrap px-4 py-2.5 text-left font-mono text-xs font-medium uppercase tracking-wide text-ink-500";
const TD = "border-t border-ink-200 px-4 py-2.5 align-top text-ink-700";

const SURFACE_ORDER = [
  "js",
  "py",
  "go",
  "java",
  "rust",
  "csharp",
  "any",
  "tls-config",
  "ssh-config",
  "iac",
];

const SURFACE_LABEL: Record<string, string> = {
  js: "JavaScript / TypeScript",
  py: "Python",
  go: "Go",
  java: "Java / Kotlin",
  rust: "Rust",
  csharp: "C# / .NET",
  any: "Cross-language & config",
  "tls-config": "TLS configuration",
  "ssh-config": "SSH configuration",
  iac: "Infrastructure as code",
};

function CitationText({
  citation,
}: {
  citation: { document: string; section: string; edition: string; url?: string };
}) {
  const editionId = editionIdForDocument(citation.document);
  return (
    <span className="text-xs text-ink-600">
      {editionId ? (
        <Link
          href={`/standards/#${editionAnchor(editionId)}`}
          className="font-medium text-accent-700 hover:underline"
        >
          {citation.document}
        </Link>
      ) : (
        citation.document
      )}{" "}
      · {citation.section} · {citation.edition}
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

function ruleSeverityChip(severity: string | undefined) {
  if (severity === "red" || severity === "yellow") {
    return (
      <StatusChip token={severityStatus(severity)}>{severity}</StatusChip>
    );
  }
  return (
    <span className="font-mono text-xs uppercase tracking-wide text-ink-600">
      {severity ?? "inventory"}
    </span>
  );
}

export default function Rules() {
  const data = getRulesData();
  const surfaces = [
    ...SURFACE_ORDER.filter((s) => data.rules.some((rule) => rule.surface === s)),
    ...[...new Set(data.rules.map((rule) => rule.surface))].filter(
      (s) => !SURFACE_ORDER.includes(s),
    ),
  ];

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-report px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="max-w-prose">
          <p className="font-mono text-xs font-medium uppercase tracking-widest text-accent-700">
            Reference
          </p>
          <h1 className="mt-2">Detection rules</h1>
          <p className="mt-4 leading-relaxed text-ink-600">
            Every detection and inventory rule the scanner ships, with its
            surface, kind, classification, and standards citation. Raw
            detection patterns are not published. Rule data version:{" "}
            <code className="font-mono text-ink-900">
              {data.ruleDataVersion}
            </code>
            .
          </p>
        </div>

        <section className="mt-10" aria-labelledby="language-coverage-heading">
          <h2 id="language-coverage-heading" className={SECTION_HEADING}>
            Language support and coverage
          </h2>
          <p className="mt-3 max-w-prose text-sm leading-relaxed text-ink-600">
            A language is scanned only when its fixture gate passes. Detected
            languages without rules are reported as uncovered, never silently
            ignored. Gate checked {data.gateCheckedAt || "—"}.
          </p>
          <div className="mt-4 overflow-x-auto rounded-card border border-ink-200 bg-white">
            <table className="w-full min-w-[44rem] border-collapse text-left text-sm">
              <thead className="bg-ink-50">
                <tr>
                  <th className={TH}>Language</th>
                  <th className={TH}>Extensions</th>
                  <th className={TH}>Rules</th>
                  <th className={TH}>Fixture gate</th>
                </tr>
              </thead>
              <tbody>
                {data.supported.map((language) => (
                  <tr key={language.language}>
                    <td className={`${TD} font-mono text-ink-900`}>
                      {language.language}
                      {language.stretch ? " (stretch)" : ""}
                    </td>
                    <td className={`${TD} font-mono text-xs`}>
                      {language.extensions.join(", ")}
                    </td>
                    <td className={TD}>
                      {language.rulesAvailable ? "enabled" : "not available"}
                    </td>
                    <td className={TD}>
                      {language.passed === undefined
                        ? "—"
                        : language.passed
                          ? "passed"
                          : "failed"}{" "}
                      {language.details ? (
                        <span className="block text-xs text-ink-500">
                          {language.details}
                        </span>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 rounded-card border border-ink-200 bg-ink-50/60 p-4 text-sm text-ink-700">
            <p className="font-mono text-xs uppercase tracking-wide text-ink-500">
              Detected but uncovered languages
            </p>
            <p className="mt-2">
              {data.uncovered
                .map(
                  (item) =>
                    `${item.language} (${item.extensions.join(", ")})`,
                )
                .join(" · ")}
            </p>
          </div>
        </section>

        {surfaces.map((surface) => {
          const rules = data.rules.filter((rule) => rule.surface === surface);
          return (
            <section key={surface} className="mt-10">
              <h2 className={SECTION_HEADING}>
                {SURFACE_LABEL[surface] ?? surface}{" "}
                <span className="font-mono text-sm font-normal text-ink-500">
                  ({rules.length})
                </span>
              </h2>
              <div className="mt-4 overflow-x-auto rounded-card border border-ink-200 bg-white">
                <table className="w-full min-w-[52rem] border-collapse text-left text-sm">
                  <thead className="bg-ink-50">
                    <tr>
                      <th className={TH}>Rule</th>
                      <th className={TH}>Kind</th>
                      <th className={TH}>Classification</th>
                      <th className={TH}>Description</th>
                      <th className={TH}>Citation</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rules.map((rule) => (
                      <tr key={rule.id} id={ruleAnchor(rule.id)}>
                        <td className={`${TD} font-mono text-ink-900`}>
                          {rule.id}
                        </td>
                        <td className={`${TD} font-mono text-xs`}>
                          {rule.kind}
                        </td>
                        <td className={TD}>
                          {ruleSeverityChip(rule.severity)}
                          {rule.weakness ? (
                            <span className="block text-xs text-ink-500">
                              {rule.weakness}
                            </span>
                          ) : null}
                        </td>
                        <td className={TD}>{rule.description}</td>
                        <td className={TD}>
                          <CitationText citation={rule.citation} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}

        <section className="mt-10" aria-labelledby="inventory-rules-heading">
          <h2 id="inventory-rules-heading" className={SECTION_HEADING}>
            Inventory rules ({data.inventoryRules.length})
          </h2>
          <p className="mt-3 max-w-prose text-sm leading-relaxed text-ink-600">
            Inventory-only rules recognise algorithm names and usages for the
            cryptographic inventory; they do not raise findings by themselves.
          </p>
          <div className="mt-4 overflow-x-auto rounded-card border border-ink-200 bg-white">
            <table className="w-full min-w-[48rem] border-collapse text-left text-sm">
              <thead className="bg-ink-50">
                <tr>
                  <th className={TH}>Rule</th>
                  <th className={TH}>Algorithm</th>
                  <th className={TH}>Primitive</th>
                  <th className={TH}>Description</th>
                  <th className={TH}>Citation</th>
                </tr>
              </thead>
              <tbody>
                {data.inventoryRules.map((rule) => (
                  <tr key={rule.id} id={ruleAnchor(rule.id)}>
                    <td className={`${TD} font-mono text-ink-900`}>
                      {rule.id}
                    </td>
                    <td className={`${TD} font-mono`}>{rule.algorithm}</td>
                    <td className={TD}>
                      {rule.primitive}
                      {rule.keyBits ? ` · ${rule.keyBits}-bit` : ""}
                    </td>
                    <td className={TD}>{rule.description}</td>
                    <td className={TD}>
                      <CitationText citation={rule.citation} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
