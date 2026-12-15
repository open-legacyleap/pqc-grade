"use client";

import Link from "next/link";
import { useState } from "react";

import { IllustrativeStamp } from "@/components/illustrative-stamp";
import { GradeTile } from "@/components/ui/grade-tile";
import { StatusChip } from "@/components/ui/status-chip";
import type { ShowcaseFinding, ShowcaseSample } from "@/lib/showcase";
import {
  severityStatus,
  verdictStatus,
  type Severity,
} from "@/lib/status";

type Filter = "all" | "red" | "yellow" | "info" | "other";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "red", label: "Red" },
  { id: "yellow", label: "Yellow" },
  { id: "info", label: "Info" },
  { id: "other", label: "Unrated" },
];

function findingBucket(finding: ShowcaseFinding): Exclude<Filter, "all"> {
  if (finding.severity === "red") return "red";
  if (finding.severity === "yellow") return "yellow";
  if (finding.severity === "info") return "info";
  return "other";
}

function severityLabel(severity: Severity | undefined): string {
  return severity ? severity : "unrated";
}

function CitationLine({ citation }: { citation?: ShowcaseFinding["citation"] }) {
  if (!citation) return <span className="text-ink-500">No citation on record</span>;
  return (
    <span>
      {citation.document} · {citation.section} · {citation.edition}
      {citation.url ? (
        <>
          {" · "}
          <a
            href={citation.url}
            className="font-medium text-accent-700 hover:underline"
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

function SamplePanel({
  sample,
  active,
}: {
  sample: ShowcaseSample;
  active: boolean;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const visibleFindings =
    filter === "all"
      ? sample.findings
      : sample.findings.filter((finding) => findingBucket(finding) === filter);
  const [selectedId, setSelectedId] = useState<string | undefined>(
    sample.findings[0]?.id,
  );
  const selected =
    visibleFindings.find((finding) => finding.id === selectedId) ??
    visibleFindings[0];

  return (
    <article
      hidden={!active}
      data-testid={`showcase-panel-${sample.slug}`}
      className="min-w-0 rounded-card border border-ink-200 bg-white p-5 sm:p-6"
    >
      <IllustrativeStamp
        envelope={{ scanTime: sample.scanTime, tool: sample.tool }}
        label={sample.label}
      />

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold tracking-tight text-ink-950">
            {sample.label}
          </h3>
          <p className="mt-1 text-sm text-ink-600">
            profile <code className="font-mono text-ink-900">{sample.profile}</code>
            {" · "}
            {sample.coverage.filesScanned}/{sample.coverage.filesTotal} files
            scanned
            {" · "}
            {sample.findings.length} shown findings of {sample.counts.findings}
            {" · "}
            {sample.counts.inventory} inventory rows
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs uppercase tracking-wide text-ink-500">
            Verdict
          </span>
          <StatusChip token={verdictStatus(sample.verdict.verdict)}>
            {sample.verdict.ranked
              ? sample.verdict.verdict
              : `withheld (${sample.verdict.reason ?? "unranked"})`}
          </StatusChip>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <GradeTile
          label="Quantum exposure"
          value={
            sample.grades.exposure === null
              ? "not graded"
              : `${sample.grades.exposure}/3`
          }
          caption="Quantum-vulnerable asymmetric crypto"
        />
        <GradeTile
          label="Primitive strength"
          value={`red ${sample.grades.strength.red} · yellow ${sample.grades.strength.yellow}`}
          caption={
            sample.grades.strength.grade === null
              ? "grade not raised"
              : `grade ${sample.grades.strength.grade}/3`
          }
        />
        <GradeTile
          label="Crypto agility"
          value={
            sample.grades.agility === null
              ? "not graded"
              : `${sample.grades.agility}/3`
          }
          caption="Crypto agility and PQC readiness"
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-mono text-xs font-semibold uppercase tracking-wide text-ink-500">
              Findings
            </h4>
            <div
              className="flex flex-wrap gap-1.5"
              role="group"
              aria-label="Filter findings by sealed status"
            >
              {FILTERS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={filter === option.id}
                  onClick={() => setFilter(option.id)}
                  className={
                    filter === option.id
                      ? "rounded-full border border-accent-600 bg-accent-50 px-2.5 py-0.5 font-mono text-xs font-medium text-accent-700"
                      : "rounded-full border border-ink-200 px-2.5 py-0.5 font-mono text-xs font-medium text-ink-600 hover:border-ink-400"
                  }
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {visibleFindings.length === 0 ? (
            <p className="mt-3 text-sm text-ink-600">
              No sealed findings in this status for this sample.
            </p>
          ) : (
            <ul className="mt-3 list-none space-y-2 p-0">
              {visibleFindings.map((finding) => {
                const isSelected = selected?.id === finding.id;
                return (
                  <li key={finding.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(finding.id)}
                      aria-pressed={isSelected}
                      className={
                        isSelected
                          ? "w-full rounded-card border border-accent-600 bg-accent-50/60 px-3 py-2 text-left"
                          : "w-full rounded-card border border-ink-200 px-3 py-2 text-left hover:border-ink-400"
                      }
                    >
                      <span className="flex flex-wrap items-center gap-2">
                        <StatusChip
                          token={
                            finding.severity
                              ? severityStatus(finding.severity)
                              : "neutral"
                          }
                        >
                          {severityLabel(finding.severity)}
                        </StatusChip>
                        <span className="font-mono text-xs font-medium text-ink-900">
                          {finding.algorithm}
                        </span>
                        <span className="text-xs text-ink-500">{finding.rule}</span>
                      </span>
                      <span className="mt-1 block truncate font-mono text-xs text-ink-600">
                        {finding.file}:{finding.line}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="min-w-0">
          {selected ? (
            <div
              data-testid="showcase-finding-detail"
              className="rounded-card border border-ink-200 bg-ink-50/60 p-4 text-sm text-ink-700"
            >
              <p className="font-mono text-xs font-semibold uppercase tracking-wide text-ink-500">
                Finding detail
              </p>
              <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2">
                <div>
                  <dt className="font-mono text-xs text-ink-500">Rule</dt>
                  <dd className="font-mono text-ink-900">{selected.rule}</dd>
                </div>
                <div>
                  <dt className="font-mono text-xs text-ink-500">Algorithm</dt>
                  <dd className="text-ink-900">{selected.algorithm}</dd>
                </div>
                <div className="min-w-0 sm:col-span-2">
                  <dt className="font-mono text-xs text-ink-500">Location</dt>
                  <dd className="break-all font-mono text-xs text-ink-900">
                    {selected.file}:{selected.line}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-xs text-ink-500">Basis</dt>
                  <dd className="font-mono text-ink-900">{selected.basis}</dd>
                </div>
                <div>
                  <dt className="font-mono text-xs text-ink-500">Path class</dt>
                  <dd className="text-ink-900">{selected.pathClass ?? "—"}</dd>
                </div>
                {selected.weakness ? (
                  <div className="sm:col-span-2">
                    <dt className="font-mono text-xs text-ink-500">Weakness</dt>
                    <dd className="text-ink-900">{selected.weakness}</dd>
                  </div>
                ) : null}
                <div className="sm:col-span-2">
                  <dt className="font-mono text-xs text-ink-500">Citation</dt>
                  <dd className="text-xs text-ink-600">
                    <CitationLine citation={selected.citation} />
                  </dd>
                </div>
              </dl>
            </div>
          ) : (
            <p className="text-sm text-ink-600">
              Select a finding to inspect its sealed evidence.
            </p>
          )}

          <div className="mt-4">
            <h4 className="font-mono text-xs font-semibold uppercase tracking-wide text-ink-500">
              Inventory
            </h4>
            <ul className="mt-2 list-none space-y-1.5 p-0 text-sm">
              {sample.inventory.map((entry) => (
                <li
                  key={`${entry.algorithm}-${entry.family}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-ink-200 px-3 py-1.5"
                >
                  <span className="min-w-0">
                    <span className="font-mono font-medium text-ink-900">
                      {entry.algorithm}
                    </span>
                    <span className="text-ink-500"> · {entry.family}</span>
                  </span>
                  <span className="font-mono text-xs text-ink-600">
                    {entry.quantumVulnerable
                      ? "quantum-vulnerable"
                      : "not flagged"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <p className="mt-5 text-sm">
        <Link
          href={`/samples/${sample.slug}/`}
          className="font-medium text-accent-700 hover:underline"
        >
          View the full sample report for {sample.label}
        </Link>
      </p>
    </article>
  );
}

// Interactive sealed sample showcase (change marketing-wow-site, design D4).
// Client-side state only switches samples, filters sealed findings, and
// selects a finding for display. No input accepts a target or URL and no
// sealed value is recomputed.
export function ExploreScan({ samples }: { samples: ShowcaseSample[] }) {
  const [activeSlug, setActiveSlug] = useState(samples[0]?.slug ?? "");
  if (samples.length === 0) return null;

  return (
    <div data-testid="explore-scan" className="min-w-0">
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Sealed sample reports">
        {samples.map((sample) => {
          const active = sample.slug === activeSlug;
          return (
            <button
              key={sample.slug}
              type="button"
              role="tab"
              id={`showcase-tab-${sample.slug}`}
              aria-selected={active}
              aria-controls={`showcase-panel-${sample.slug}`}
              onClick={() => setActiveSlug(sample.slug)}
              className={
                active
                  ? "rounded-card border border-accent-600 bg-accent-50 px-3 py-1.5 font-mono text-xs font-semibold text-accent-700"
                  : "rounded-card border border-ink-200 bg-white px-3 py-1.5 font-mono text-xs font-medium text-ink-600 hover:border-ink-400"
              }
            >
              {sample.label}
            </button>
          );
        })}
      </div>
      <div className="mt-4">
        {samples.map((sample) => (
          <SamplePanel
            key={sample.slug}
            sample={sample}
            active={sample.slug === activeSlug}
          />
        ))}
      </div>
    </div>
  );
}
