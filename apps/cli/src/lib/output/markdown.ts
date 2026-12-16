// SPDX-License-Identifier: Apache-2.0
// Markdown report renderer (task 7.2; readiness-reports spec).
//
// Layout order: verdict with profile and reason, coverage and not-examined,
// per-algorithm inventory with status, findings ordered Red then Yellow then
// quantum-vulnerable then PQC, and agility details. The score, when requested,
// appears after the verdict and is labelled estimated. Every finding shows
// file, line, rule id, path class, basis and its standards citation.

import { writeFileSync } from "node:fs";
import type { Finding, ScanResult, Severity } from "../../types.js";
import { profileSourceCitation } from "../evaluate/profile.js";

function escapeCell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\n/g, " ");
}

function citationText(f: Finding): string {
  const c = f.citation;
  return `${c.document} ${c.section} (${c.edition})`;
}

function findingRow(f: Finding): string {
  const bits = [
    `\`${f.file}:${f.line}\``,
    f.rule,
    f.algorithm + (f.paramSet ? ` (${f.paramSet})` : ""),
    f.pathClass.value,
    f.basis,
    citationText(f),
  ];
  return `| ${bits.map(escapeCell).join(" | ")} |`;
}

const FINDING_HEADER =
  "| File:line | Rule | Algorithm | Path class | Basis | Citation |\n| --- | --- | --- | --- | --- | --- |";

function severityOf(f: Finding): Severity | undefined {
  return f.severity;
}

/** Render the result as a Markdown report. */
export function renderMarkdownReport(result: ScanResult): string {
  const lines: string[] = [];
  const v = result.verdict;
  const g = result.grades;

  lines.push("# PQC Grade report");
  lines.push("");
  lines.push(`**Verdict:** ${v.verdict} (profile: ${result.profile})`);
  if (v.reason) lines.push(`**Reason:** ${v.reason}`);
  lines.push(`**Confidence:** ${v.confidence} · **Basis:** ${v.basis}`);
  if (result.score) {
    const capNote = result.score.capped
      ? ` — capped (uncapped ${result.score.uncapped}, cap ${result.score.cap?.constant}: ${result.score.cap?.reason})`
      : "";
    lines.push(`**Score:** ${result.score.value}/100 (estimated${capNote})`);
  } else {
    lines.push("**Score:** not requested");
  }
  lines.push("");
  lines.push(`Scan time: ${result.scanTime} · Target: ${result.target}`);
  lines.push(
    `Standards data: ${result.standards.version} · PQC snapshot: ${result.standards.snapshot.version} (${result.standards.snapshot.date})${result.standards.snapshot.stale ? " — STALE (older than 180 days)" : ""}`,
  );
  lines.push("");

  // Coverage and not-examined.
  lines.push("## Coverage");
  lines.push("");
  lines.push(`- Files scanned: ${result.coverage.filesScanned} of ${result.coverage.filesTotal} candidates`);
  if (result.coverage.skipped.length > 0) {
    const skipped = result.coverage.skipped.map((s) => `${s.reason} (${s.count})`).join(", ");
    lines.push(`- Skipped: ${skipped}`);
  }
  lines.push(`- Scope limited: ${result.coverage.scopeLimited ? `yes — ${result.coverage.unreadCandidates} candidate(s) unread` : "no"}`);
  if (result.coverage.uncoveredLanguages.length > 0) {
    const langs = result.coverage.uncoveredLanguages.map((u) => `${u.language} (${u.fileCount})`).join(", ");
    lines.push(`- Uncovered languages: ${langs}`);
  }
  lines.push("- Not examined:");
  for (const surface of result.coverage.notExamined) {
    lines.push(`  - ${surface}`);
  }
  lines.push("");

  // Inventory.
  lines.push("## Inventory");
  lines.push("");
  if (result.inventory.length === 0) {
    lines.push("The inventory is empty for the scanned surfaces. This is not evidence that no cryptography is used.");
  } else {
    lines.push("| Algorithm | Family | Param set | KEX | Sig | Unclass. | Core | Non-core | Discounted | Status | Citation |");
    lines.push("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
    for (const e of result.inventory) {
      const discounted =
        e.countsByPathClass.test + e.countsByPathClass.fixture + e.countsByPathClass.vendored + e.countsByPathClass.example;
      const status = e.status?.status ?? e.statusNote ?? "—";
      const citation = e.status ? `${e.status.citation.document} ${e.status.citation.section}` : "—";
      const cells = [
        e.algorithm,
        e.family,
        e.paramSet ?? "—",
        e.countsByUse["key-exchange"],
        e.countsByUse.signature,
        e.countsByUse.unclassified,
        e.countsByPathClass.core,
        e.countsByPathClass["non-core"],
        discounted,
        status,
        citation,
      ];
      lines.push(`| ${cells.map((x) => escapeCell(String(x))).join(" | ")} |`);
    }
  }
  lines.push("");

  // Findings, ordered Red → Yellow → quantum-vulnerable → PQC.
  const red = result.findings.filter((f) => severityOf(f) === "red");
  const yellow = result.findings.filter((f) => severityOf(f) === "yellow");
  const quantumVuln = result.findings.filter((f) => f.severity === undefined && f.family === "classical-asymmetric");
  const pqc = result.findings.filter((f) =>
    f.severity === undefined &&
    (f.kind === "pqc-use" || f.kind === "hybrid-component" || f.family.startsWith("pqc") || f.family === "hybrid"),
  );
  const other = result.findings.filter(
    (f) => !red.includes(f) && !yellow.includes(f) && !quantumVuln.includes(f) && !pqc.includes(f),
  );

  lines.push("## Findings");
  lines.push("");
  const sections: Array<[string, Finding[]]> = [
    [`Red (${red.length})`, red],
    [`Yellow (${yellow.length})`, yellow],
    [`Quantum-vulnerable (${quantumVuln.length})`, quantumVuln],
    [`PQC (${pqc.length})`, pqc],
  ];
  for (const [title, findings] of sections) {
    lines.push(`### ${title}`);
    lines.push("");
    if (findings.length === 0) {
      lines.push("_None._");
    } else {
      lines.push(FINDING_HEADER);
      for (const f of findings) lines.push(findingRow(f));
    }
    lines.push("");
  }
  if (other.length > 0) {
    lines.push(`### Inventory and agility signals (${other.length})`);
    lines.push("");
    lines.push(FINDING_HEADER);
    for (const f of other) lines.push(findingRow(f));
    lines.push("");
  }

  // Suppressed and hybrid credits.
  lines.push(`### Suppressed (${result.suppressed.total})`);
  lines.push("");
  if (result.suppressed.matches.length === 0) {
    lines.push("_None._");
  } else {
    lines.push("| File:line | Rule | Reason | Source |");
    lines.push("| --- | --- | --- | --- |");
    for (const m of result.suppressed.matches) {
      lines.push(`| \`${escapeCell(m.file)}:${m.line}\` | ${escapeCell(m.rule)} | ${escapeCell(m.reason)} | ${m.source} |`);
    }
  }
  lines.push("");
  lines.push(`### Hybrid credits (${result.hybridCredits.length})`);
  lines.push("");
  if (result.hybridCredits.length === 0) {
    lines.push("_None._");
  } else {
    lines.push("| File:line | Hybrid | Classical component credited | Basis |");
    lines.push("| --- | --- | --- | --- |");
    for (const c of result.hybridCredits) {
      lines.push(`| \`${escapeCell(c.file)}:${c.line}\` | ${escapeCell(c.hybrid)} | ${escapeCell(c.classicalComponent)} | ${c.basis} |`);
    }
  }
  lines.push("");

  // Agility details.
  lines.push("## Agility");
  lines.push("");
  lines.push(`- Direct call-site files: ${result.agility.callSiteFiles} (${result.agility.coreCallSiteFiles} core)`);
  lines.push(`- Configuration-selected algorithms: ${result.agility.configSelectedAlgorithms ? "yes" : "no"}`);
  lines.push(`- CBOM present: ${result.agility.cbomPresent ? "yes" : "no"}${result.agility.cbomFiles.length > 0 ? ` (${result.agility.cbomFiles.filter((f) => f.excluded).length} self-produced excluded)` : ""}`);
  if (result.libraries.length > 0) {
    lines.push("- Libraries:");
    for (const l of result.libraries) {
      lines.push(
        `  - ${l.ecosystem}/${l.name}${l.version ? `@${l.version}` : ""} — PQC path: ${l.pqcPath}${l.snapshotMinVersion ? ` (minimum ${l.snapshotMinVersion})` : ""}`,
      );
    }
  } else {
    lines.push("- Libraries: none detected");
  }
  lines.push("");

  // Baseline comparison, when present.
  if (result.baseline) {
    lines.push("## Baseline comparison");
    lines.push("");
    lines.push(`Compared with the scan of ${result.baseline.comparedWith}:`);
    lines.push(`- Added findings: ${result.baseline.added.length}`);
    for (const id of result.baseline.added) lines.push(`  - \`${escapeCell(id)}\``);
    lines.push(`- Removed findings: ${result.baseline.removed.length}`);
    for (const id of result.baseline.removed) lines.push(`  - \`${escapeCell(id)}\``);
    lines.push(`- Changed findings: ${result.baseline.changed.length}`);
    for (const id of result.baseline.changed) lines.push(`  - \`${escapeCell(id)}\``);
    if (result.baseline.verdictChange) {
      lines.push(
        `- Verdict change: ${result.baseline.verdictChange.from} → ${result.baseline.verdictChange.to}`,
      );
    }
    lines.push("");
  }

  // Measured vs estimated.
  lines.push("## Measured and estimated");
  lines.push("");
  const measuredCount = result.findings.filter((f) => f.basis === "measured").length;
  const estimatedCount = result.findings.filter((f) => f.basis === "estimated").length;
  lines.push(
    `- Findings: ${measuredCount} measured (parsed structures), ${estimatedCount} estimated (pattern matches).`,
  );
  lines.push(
    `- The verdict, grades and agility are ${v.basis === "measured" ? "measured" : "estimated"}${v.basis === "measured" ? "" : " (derived from pattern-matched findings)"}.`,
  );
  lines.push("- Path classes are estimated (a naming heuristic).");
  lines.push("");

  // Pinned source editions, so a human reader sees the same provenance the
  // JSON report carries.
  lines.push("## Standards sources");
  lines.push("");
  lines.push(
    `Data version ${result.standards.version}. Pinned editions this report relies on:`,
  );
  lines.push("");
  lines.push("| Document | Edition | Verification | Retrieved |");
  lines.push("| --- | --- | --- | --- |");
  for (const source of profileSourceCitation(result.standards, result.profile)) {
    const document = source.url
      ? `[${escapeCell(source.document)}](${source.url})`
      : escapeCell(source.document);
    lines.push(
      `| ${document} | ${escapeCell(source.edition)} | ${source.verification} | ${source.retrieved} |`,
    );
  }
  lines.push("");
  lines.push("---");
  lines.push("_Generated by pqcgrade. Static analysis only: no target code was executed and no network connection was made._");
  lines.push("");
  return lines.join("\n");
}

/** Write the Markdown report to a path. */
export function writeMarkdownReport(result: ScanResult, path: string): void {
  writeFileSync(path, renderMarkdownReport(result), "utf8");
}