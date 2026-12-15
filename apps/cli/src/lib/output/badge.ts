// SPDX-License-Identifier: Apache-2.0
// Badge SVG (task 7.6; readiness-reports spec).
//
// A self-contained SVG stating the verdict, the profile, the scan month and
// coverage. The badge refuses `insufficient-data` and missing results, states
// that the verdict is for scanned source, never claims quantum-safe unless
// the verdict is quantum-safe, and uses no third-party name, logo or link.

import { writeFileSync } from "node:fs";
import type { ScanResult, VerdictValue } from "../../types.js";

/** Verdict colors (self-contained; no third-party assets). */
const VERDICT_COLORS: Record<VerdictValue, string> = {
  "quantum-safe": "#2e7d32",
  "in-transition": "#f9a825",
  "migration-owed": "#ef6c00",
  "not-started": "#c62828",
  "no-crypto-in-source": "#546e7a",
  "insufficient-data": "#9e9e9e",
};

const LABEL = "PQC grade";
const CHAR_WIDTH = 6.2; // approximate advance width at font-size 11
const PAD = 10;

function esc(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function monthLabel(scanTime: string): string {
  const d = new Date(scanTime);
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const month = months[d.getUTCMonth()] ?? "";
  return `${month} ${d.getUTCFullYear()}`;
}

function profileLabel(profile: string): string {
  return profile === "cnsa2" ? "CNSA 2.0" : "NIST";
}

/** Coverage statement for the accessible text. */
function coverageStatement(result: ScanResult): string {
  const parts = [`coverage is limited to scanned source (${result.coverage.filesScanned} of ${result.coverage.filesTotal} candidate files scanned)`];
  if (result.coverage.scopeLimited) {
    parts.push(`the walk was scope-limited (${result.coverage.unreadCandidates} candidate(s) unread)`);
  }
  if (result.coverage.uncoveredLanguages.length > 0) {
    const langs = result.coverage.uncoveredLanguages.map((u) => u.language).join(", ");
    parts.push(`uncovered languages: ${langs}`);
  }
  return parts.join("; ");
}

/** Render the badge SVG for a scan result. */
export function renderBadgeSvg(result: ScanResult): string {
  const verdict = result.verdict.verdict;
  const color = VERDICT_COLORS[verdict];
  const profile = profileLabel(result.profile);
  const month = monthLabel(result.scanTime);
  const meta = `${profile} · ${month}`;

  const labelWidth = Math.round(LABEL.length * CHAR_WIDTH + PAD * 2);
  const valueWidth = Math.round(verdict.length * CHAR_WIDTH + PAD * 2);
  const metaWidth = Math.round(meta.length * CHAR_WIDTH + PAD * 2);
  const totalWidth = labelWidth + valueWidth + metaWidth;

  const title = `PQC Grade: ${verdict} (${profile}) — ${month}`;
  const desc = `Verdict ${verdict} under the ${profile} profile, scanned ${month}. ${coverageStatement(result)}. This verdict is for scanned source only.`;

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="20" role="img" aria-labelledby="badge-title badge-desc">`,
    `  <title id="badge-title">${esc(title)}</title>`,
    `  <desc id="badge-desc">${esc(desc)}</desc>`,
    `  <rect width="${labelWidth}" height="20" fill="#444d56"/>`,
    `  <rect x="${labelWidth}" width="${valueWidth}" height="20" fill="${color}"/>`,
    `  <rect x="${labelWidth + valueWidth}" width="${metaWidth}" height="20" fill="#444d56"/>`,
    `  <g fill="#fff" text-anchor="middle" font-family="DejaVu Sans,Verdana,Geneva,sans-serif" font-size="11">`,
    `    <text x="${labelWidth / 2}" y="14">${esc(LABEL)}</text>`,
    `    <text x="${labelWidth + valueWidth / 2}" y="14">${esc(verdict)}</text>`,
    `    <text x="${labelWidth + valueWidth + metaWidth / 2}" y="14">${esc(meta)}</text>`,
    `  </g>`,
    `</svg>`,
    "",
  ].join("\n");
}

export interface BadgeWriteResult {
  written: boolean;
  /** Reason printed to stderr when the badge was refused or the write failed. */
  reason?: string;
}

/**
 * Write the badge, applying the refusal rules. Returns whether it was
 * written; the reason is passed to the stderr callback. Never alters the
 * scan result.
 */
export function writeBadge(
  result: ScanResult | null,
  path: string,
  stderr: (message: string) => void,
): BadgeWriteResult {
  if (result === null) {
    const reason = "no scan result exists; no badge written";
    stderr(reason);
    return { written: false, reason };
  }
  if (result.verdict.verdict === "insufficient-data") {
    const reason = "the verdict is insufficient-data; a badge would overclaim, so none was written";
    stderr(reason);
    return { written: false, reason };
  }
  try {
    writeFileSync(path, renderBadgeSvg(result), "utf8");
    return { written: true };
  } catch (err) {
    const reason = `badge write failed (${String(err)}); the verdict and exit code are unchanged`;
    stderr(reason);
    return { written: false, reason };
  }
}