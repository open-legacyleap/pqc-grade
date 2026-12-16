// SPDX-License-Identifier: Apache-2.0
// HTML report renderer (task 7.2; readiness-reports spec).
//
// Same content and order as the Markdown report: verdict with profile and
// reason, coverage and not-examined, inventory with status, findings ordered
// Red → Yellow → quantum-vulnerable → PQC, agility details, and the measured
// vs estimated statement. The score, when requested, appears after the verdict
// and is labelled estimated.

import { writeFileSync } from "node:fs";
import type { Finding, ScanResult } from "../../types.js";
import { profileSourceCitation } from "../evaluate/profile.js";

function esc(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function citationText(f: Finding): string {
  const c = f.citation;
  return `${c.document} ${c.section} (${c.edition})`;
}

function findingTable(findings: Finding[]): string {
  if (findings.length === 0) return "<p><em>None.</em></p>";
  const rows = findings
    .map(
      (f) =>
        `<tr><td><code>${esc(f.file)}:${f.line}</code></td><td>${esc(f.rule)}</td><td>${esc(f.algorithm)}${f.paramSet ? ` (${esc(f.paramSet)})` : ""}</td><td>${esc(f.pathClass.value)}</td><td>${f.basis}</td><td>${esc(citationText(f))}</td></tr>`,
    )
    .join("\n");
  return `<table>
<thead><tr><th>File:line</th><th>Rule</th><th>Algorithm</th><th>Path class</th><th>Basis</th><th>Citation</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>`;
}

/** Render the result as a self-contained HTML report. */
export function renderHtmlReport(result: ScanResult): string {
  const v = result.verdict;
  const parts: string[] = [];

  parts.push("<!DOCTYPE html>");
  parts.push('<html lang="en">');
  parts.push("<head>");
  parts.push('<meta charset="utf-8">');
  parts.push(`<title>PQC Grade report — ${esc(v.verdict)}</title>`);
  parts.push("<style>");
  parts.push(
    "body{font-family:system-ui,sans-serif;margin:2rem;max-width:60rem;color:#111}table{border-collapse:collapse;width:100%;margin:0.5rem 0}th,td{border:1px solid #ccc;padding:0.35rem 0.5rem;text-align:left;font-size:0.9rem}th{background:#f2f2f2}code{background:#f6f6f6;padding:0 0.2rem}h2{border-bottom:1px solid #ccc;padding-bottom:0.2rem}.verdict{font-size:1.2rem;font-weight:600}.meta{color:#444;font-size:0.9rem}",
  );
  parts.push("</style>");
  parts.push("</head>");
  parts.push("<body>");
  parts.push("<h1>PQC Grade report</h1>");

  // Verdict.
  parts.push('<p class="verdict">');
  parts.push(`Verdict: <strong>${esc(v.verdict)}</strong> (profile: ${esc(result.profile)})`);
  parts.push("</p>");
  if (v.reason) parts.push(`<p><strong>Reason:</strong> ${esc(v.reason)}</p>`);
  parts.push(
    `<p class="meta">Confidence: ${esc(v.confidence)} · Basis: ${esc(v.basis)} · Scan time: ${esc(result.scanTime)} · Target: ${esc(result.target)}</p>`,
  );
  if (result.score) {
    const capNote = result.score.capped
      ? ` — capped (uncapped ${result.score.uncapped}, cap ${result.score.cap?.constant}: ${esc(result.score.cap?.reason ?? "")})`
      : "";
    parts.push(
      `<p class="meta"><strong>Score:</strong> ${result.score.value}/100 (estimated${capNote})</p>`,
    );
  } else {
    parts.push('<p class="meta"><strong>Score:</strong> not requested</p>');
  }
  parts.push(
    `<p class="meta">Standards data: ${esc(result.standards.version)} · PQC snapshot: ${esc(result.standards.snapshot.version)} (${esc(result.standards.snapshot.date)})${result.standards.snapshot.stale ? " — <strong>STALE</strong> (older than 180 days)" : ""}</p>`,
  );

  // Coverage.
  parts.push("<h2>Coverage</h2>");
  parts.push("<ul>");
  parts.push(`<li>Files scanned: ${result.coverage.filesScanned} of ${result.coverage.filesTotal} candidates</li>`);
  if (result.coverage.skipped.length > 0) {
    parts.push(
      `<li>Skipped: ${result.coverage.skipped.map((s) => `${esc(s.reason)} (${s.count})`).join(", ")}</li>`,
    );
  }
  parts.push(
    `<li>Scope limited: ${result.coverage.scopeLimited ? `yes — ${result.coverage.unreadCandidates} candidate(s) unread` : "no"}</li>`,
  );
  if (result.coverage.uncoveredLanguages.length > 0) {
    parts.push(
      `<li>Uncovered languages: ${result.coverage.uncoveredLanguages.map((u) => `${esc(u.language)} (${u.fileCount})`).join(", ")}</li>`,
    );
  }
  parts.push("<li>Not examined:<ul>");
  for (const surface of result.coverage.notExamined) {
    parts.push(`<li>${esc(surface)}</li>`);
  }
  parts.push("</ul></li>");
  parts.push("</ul>");

  // Inventory.
  parts.push("<h2>Inventory</h2>");
  if (result.inventory.length === 0) {
    parts.push(
      "<p>The inventory is empty for the scanned surfaces. This is not evidence that no cryptography is used.</p>",
    );
  } else {
    const rows = result.inventory
      .map((e) => {
        const discounted =
          e.countsByPathClass.test + e.countsByPathClass.fixture + e.countsByPathClass.vendored + e.countsByPathClass.example;
        const status = e.status?.status ?? e.statusNote ?? "—";
        const citation = e.status ? `${e.status.citation.document} ${e.status.citation.section}` : "—";
        return `<tr><td>${esc(e.algorithm)}</td><td>${esc(e.family)}</td><td>${esc(e.paramSet ?? "—")}</td><td>${e.countsByUse["key-exchange"]}</td><td>${e.countsByUse.signature}</td><td>${e.countsByUse.unclassified}</td><td>${e.countsByPathClass.core}</td><td>${e.countsByPathClass["non-core"]}</td><td>${discounted}</td><td>${esc(status)}</td><td>${esc(citation)}</td></tr>`;
      })
      .join("\n");
    parts.push(`<table>
<thead><tr><th>Algorithm</th><th>Family</th><th>Param set</th><th>KEX</th><th>Sig</th><th>Unclass.</th><th>Core</th><th>Non-core</th><th>Discounted</th><th>Status</th><th>Citation</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>`);
  }

  // Findings.
  const red = result.findings.filter((f) => f.severity === "red");
  const yellow = result.findings.filter((f) => f.severity === "yellow");
  const quantumVuln = result.findings.filter((f) => f.severity === undefined && f.family === "classical-asymmetric");
  const pqc = result.findings.filter(
    (f) =>
      f.severity === undefined &&
      (f.kind === "pqc-use" || f.kind === "hybrid-component" || f.family.startsWith("pqc") || f.family === "hybrid"),
  );
  const other = result.findings.filter(
    (f) =>
      f.severity !== "red" &&
      f.severity !== "yellow" &&
      !(f.severity === undefined && f.family === "classical-asymmetric") &&
      !(f.severity === undefined && (f.kind === "pqc-use" || f.kind === "hybrid-component" || f.family.startsWith("pqc") || f.family === "hybrid")),
  );

  parts.push("<h2>Findings</h2>");
  parts.push(`<h3>Red (${red.length})</h3>`);
  parts.push(findingTable(red));
  parts.push(`<h3>Yellow (${yellow.length})</h3>`);
  parts.push(findingTable(yellow));
  parts.push(`<h3>Quantum-vulnerable (${quantumVuln.length})</h3>`);
  parts.push(findingTable(quantumVuln));
  parts.push(`<h3>PQC (${pqc.length})</h3>`);
  parts.push(findingTable(pqc));
  if (other.length > 0) {
    parts.push(`<h3>Inventory and agility signals (${other.length})</h3>`);
    parts.push(findingTable(other));
  }

  // Suppressed and hybrid credits.
  parts.push(`<h3>Suppressed (${result.suppressed.total})</h3>`);
  if (result.suppressed.matches.length === 0) {
    parts.push("<p><em>None.</em></p>");
  } else {
    const rows = result.suppressed.matches
      .map(
        (m) =>
          `<tr><td><code>${esc(m.file)}:${m.line}</code></td><td>${esc(m.rule)}</td><td>${esc(m.reason)}</td><td>${esc(m.source)}</td></tr>`,
      )
      .join("\n");
    parts.push(`<table>
<thead><tr><th>File:line</th><th>Rule</th><th>Reason</th><th>Source</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>`);
  }
  parts.push(`<h3>Hybrid credits (${result.hybridCredits.length})</h3>`);
  if (result.hybridCredits.length === 0) {
    parts.push("<p><em>None.</em></p>");
  } else {
    const rows = result.hybridCredits
      .map(
        (c) =>
          `<tr><td><code>${esc(c.file)}:${c.line}</code></td><td>${esc(c.hybrid)}</td><td>${esc(c.classicalComponent)}</td><td>${c.basis}</td></tr>`,
      )
      .join("\n");
    parts.push(`<table>
<thead><tr><th>File:line</th><th>Hybrid</th><th>Classical component credited</th><th>Basis</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>`);
  }

  // Agility.
  parts.push("<h2>Agility</h2>");
  parts.push("<ul>");
  parts.push(
    `<li>Direct call-site files: ${result.agility.callSiteFiles} (${result.agility.coreCallSiteFiles} core)</li>`,
  );
  parts.push(
    `<li>Configuration-selected algorithms: ${result.agility.configSelectedAlgorithms ? "yes" : "no"}</li>`,
  );
  parts.push(
    `<li>CBOM present: ${result.agility.cbomPresent ? "yes" : "no"}${result.agility.cbomFiles.length > 0 ? ` (${result.agility.cbomFiles.filter((f) => f.excluded).length} self-produced excluded)` : ""}</li>`,
  );
  if (result.libraries.length > 0) {
    parts.push("<li>Libraries:<ul>");
    for (const l of result.libraries) {
      parts.push(
        `<li>${esc(l.ecosystem)}/${esc(l.name)}${l.version ? `@${esc(l.version)}` : ""} — PQC path: ${esc(l.pqcPath)}${l.snapshotMinVersion ? ` (minimum ${esc(l.snapshotMinVersion)})` : ""}</li>`,
      );
    }
    parts.push("</ul></li>");
  } else {
    parts.push("<li>Libraries: none detected</li>");
  }
  parts.push("</ul>");

  // Baseline comparison, when present.
  if (result.baseline) {
    parts.push("<h2>Baseline comparison</h2>");
    parts.push(
      `<p>Compared with the scan of ${esc(result.baseline.comparedWith)}:</p>`,
    );
    parts.push("<ul>");
    parts.push(`<li>Added findings: ${result.baseline.added.length}</li>`);
    for (const id of result.baseline.added) parts.push(`<li><code>${esc(id)}</code></li>`);
    parts.push(`<li>Removed findings: ${result.baseline.removed.length}</li>`);
    for (const id of result.baseline.removed) parts.push(`<li><code>${esc(id)}</code></li>`);
    parts.push(`<li>Changed findings: ${result.baseline.changed.length}</li>`);
    for (const id of result.baseline.changed) parts.push(`<li><code>${esc(id)}</code></li>`);
    if (result.baseline.verdictChange) {
      parts.push(
        `<li>Verdict change: ${esc(result.baseline.verdictChange.from)} → ${esc(result.baseline.verdictChange.to)}</li>`,
      );
    }
    parts.push("</ul>");
  }

  // Measured vs estimated.
  parts.push("<h2>Measured and estimated</h2>");
  const measuredCount = result.findings.filter((f) => f.basis === "measured").length;
  const estimatedCount = result.findings.filter((f) => f.basis === "estimated").length;
  parts.push("<ul>");
  parts.push(
    `<li>Findings: ${measuredCount} measured (parsed structures), ${estimatedCount} estimated (pattern matches).</li>`,
  );
  parts.push(
    `<li>The verdict, grades and agility are ${v.basis === "measured" ? "measured" : "estimated"}${v.basis === "measured" ? "" : " (derived from pattern-matched findings)"}.</li>`,
  );
  parts.push("<li>Path classes are estimated (a naming heuristic).</li>");
  parts.push("</ul>");

  // Pinned source editions, so a human reader sees the same provenance the
  // JSON report carries.
  parts.push("<h2>Standards sources</h2>");
  parts.push(
    `<p class="meta">Data version ${esc(result.standards.version)}. Pinned editions this report relies on:</p>`,
  );
  const sourceRows = profileSourceCitation(result.standards, result.profile)
    .map((source) => {
      const document = source.url
        ? `<a href="${esc(source.url)}">${esc(source.document)}</a>`
        : esc(source.document);
      return `<tr><td>${document}</td><td>${esc(source.edition)}</td><td>${esc(source.verification)}</td><td>${esc(source.retrieved)}</td></tr>`;
    })
    .join("\n");
  parts.push(`<table>
<thead><tr><th>Document</th><th>Edition</th><th>Verification</th><th>Retrieved</th></tr></thead>
<tbody>
${sourceRows}
</tbody>
</table>`);

  parts.push("<hr>");
  parts.push(
    "<p class=\"meta\">Generated by pqcgrade. Static analysis only: no target code was executed and no network connection was made.</p>",
  );
  parts.push("</body>");
  parts.push("</html>");
  return parts.join("\n");
}

/** Write the HTML report to a path. */
export function writeHtmlReport(result: ScanResult, path: string): void {
  writeFileSync(path, renderHtmlReport(result), "utf8");
}