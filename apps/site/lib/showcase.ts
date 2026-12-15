// SPDX-License-Identifier: Apache-2.0
// Compact sealed-only projection for the root-route showcase (change
// marketing-wow-site, design D4). Pure selection/copying: every value comes
// verbatim from a committed envelope; nothing is computed, derived, or
// re-ranked. Delivery-safe: no filesystem access.

import type {
  SealedCitation,
  SealedFinding,
  SealedInventoryEntry,
} from "./envelope";
import { getSamples, targetDisplayLabel, type Sample } from "./samples";
import type { Severity, Verdict } from "./status";

export const SHOWCASE_SAMPLE_LIMIT = 4;
export const SHOWCASE_FINDINGS_PER_BUCKET = 4;
export const SHOWCASE_INVENTORY_LIMIT = 8;

export interface ShowcaseCitation {
  document: string;
  section: string;
  edition: string;
  url?: string;
}

export interface ShowcaseFinding {
  id: string;
  rule: string;
  algorithm: string;
  kind?: string;
  use?: string;
  family?: string;
  file: string;
  line: number;
  pathClass?: string;
  basis: string;
  severity?: Severity;
  weakness?: string;
  citation?: ShowcaseCitation;
}

export interface ShowcaseInventoryRow {
  algorithm: string;
  family: string;
  quantumVulnerable: boolean;
  countsByUse: Record<string, number>;
  countsByPathClass: Record<string, number>;
  status?: string;
  citation?: ShowcaseCitation;
}

export interface ShowcaseSample {
  slug: string;
  label: string;
  scanTime: string;
  profile: "nist" | "cnsa2";
  tool: { name: string; version: string };
  verdict: {
    verdict: Verdict;
    ranked: boolean;
    confidence: string;
    basis: string;
    reason?: string;
  };
  grades: {
    exposure: number | null;
    strength: { red: number; yellow: number; grade: number | null };
    agility: number | null;
  };
  coverage: {
    filesScanned: number;
    filesTotal: number;
    detectedLanguages: { language: string; fileCount: number }[];
  };
  counts: {
    findings: number;
    inventory: number;
    libraries: number;
  };
  findings: ShowcaseFinding[];
  inventory: ShowcaseInventoryRow[];
}

function projectCitation(citation?: SealedCitation): ShowcaseCitation | undefined {
  if (!citation) return undefined;
  return {
    document: citation.document,
    section: citation.section,
    edition: citation.edition,
    ...(citation.url ? { url: citation.url } : {}),
  };
}

function projectFinding(finding: SealedFinding): ShowcaseFinding {
  return {
    id: finding.id,
    rule: finding.rule,
    algorithm: finding.algorithm,
    ...(finding.kind ? { kind: finding.kind } : {}),
    ...(finding.use ? { use: finding.use } : {}),
    ...(finding.family ? { family: finding.family } : {}),
    file: finding.file,
    line: finding.line,
    ...(finding.pathClass?.value ? { pathClass: finding.pathClass.value } : {}),
    basis: finding.basis,
    ...(finding.severity ? { severity: finding.severity } : {}),
    ...(finding.weakness ? { weakness: finding.weakness } : {}),
    ...(projectCitation(finding.citation)
      ? { citation: projectCitation(finding.citation) }
      : {}),
  };
}

function projectInventoryRow(entry: SealedInventoryEntry): ShowcaseInventoryRow {
  return {
    algorithm: entry.algorithm,
    family: entry.family,
    quantumVulnerable: entry.quantumVulnerable,
    countsByUse: { ...entry.countsByUse },
    countsByPathClass: { ...entry.countsByPathClass },
    ...(entry.status?.status ? { status: entry.status.status } : {}),
    ...(entry.status?.citation
      ? { citation: projectCitation(entry.status.citation) }
      : {}),
  };
}

function boundedFindings(findings: SealedFinding[]): ShowcaseFinding[] {
  const buckets: Record<"red" | "yellow" | "info" | "other", number[]> = {
    red: [],
    yellow: [],
    info: [],
    other: [],
  };
  findings.forEach((finding, index) => {
    const bucket =
      finding.severity === "red"
        ? "red"
        : finding.severity === "yellow"
          ? "yellow"
          : finding.severity === "info"
            ? "info"
            : "other";
    if (buckets[bucket].length < SHOWCASE_FINDINGS_PER_BUCKET) {
      buckets[bucket].push(index);
    }
  });
  const indices = [...new Set(Object.values(buckets).flat())].sort(
    (a, b) => a - b,
  );
  return indices.map((index) => projectFinding(findings[index]));
}

/** Projects one committed sample into compact, sealed-only view data. */
export function projectShowcaseSample(sample: Sample): ShowcaseSample {
  const env = sample.envelope;
  return {
    slug: sample.slug,
    label: targetDisplayLabel(sample),
    scanTime: env.scanTime,
    profile: env.profile,
    tool: { name: env.tool.name, version: env.tool.version },
    verdict: {
      verdict: env.verdict.verdict,
      ranked: env.verdict.ranked,
      confidence: env.verdict.confidence,
      basis: env.verdict.basis,
      ...(env.verdict.reason ? { reason: env.verdict.reason } : {}),
    },
    grades: {
      exposure: env.grades.exposure,
      strength: {
        red: env.grades.strength.red,
        yellow: env.grades.strength.yellow,
        grade: env.grades.strength.grade,
      },
      agility: env.grades.agility,
    },
    coverage: {
      filesScanned: env.coverage.filesScanned,
      filesTotal: env.coverage.filesTotal,
      detectedLanguages: env.coverage.detectedLanguages.map((language) => ({
        language: language.language,
        fileCount: language.fileCount,
      })),
    },
    counts: {
      findings: env.findings.length,
      inventory: env.inventory.length,
      libraries: env.libraries.length,
    },
    findings: boundedFindings(env.findings),
    inventory: env.inventory
      .slice(0, SHOWCASE_INVENTORY_LIMIT)
      .map(projectInventoryRow),
  };
}

/**
 * Up to the limit most-recent committed samples (getSamples is already
 * ordered by sealed scan time descending), projected sealed-only.
 */
export function getShowcaseSamples(
  samples: Sample[] = getSamples(),
  limit: number = SHOWCASE_SAMPLE_LIMIT,
): ShowcaseSample[] {
  return samples.slice(0, Math.max(0, limit)).map(projectShowcaseSample);
}
