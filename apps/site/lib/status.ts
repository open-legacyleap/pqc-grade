// SPDX-License-Identifier: Apache-2.0
// The single owner of status semantics (change pqcgrade-web-site, design
// D4; restyle-site-tailwind, design D4). Color is reserved for status:
// verdicts and finding severities map to status tokens here, and no
// component may hardcode status colors.
//
// The vocabulary mirrors the CLI contract (apps/cli/src/types.ts and
// schemas/result.schema.json); lib/status.test.ts asserts the two stay in
// lockstep against the schema.

/** The status vocabulary. `neutral` is the absence of a support token. */
export type StatusToken = "error" | "warning" | "success" | "info" | "neutral";

/** Readiness verdict values (first four ranked, last two unranked). */
export const VERDICTS = [
  "quantum-safe",
  "in-transition",
  "migration-owed",
  "not-started",
  "no-crypto-in-source",
  "insufficient-data",
] as const;
export type Verdict = (typeof VERDICTS)[number];

/** Strength-finding severities. `info` marks inventory/agility-only rows. */
export const SEVERITIES = ["red", "yellow", "info"] as const;
export type Severity = (typeof SEVERITIES)[number];

const VERDICT_STATUS: Record<Verdict, StatusToken> = {
  "quantum-safe": "success",
  "in-transition": "warning",
  "migration-owed": "error",
  "not-started": "error",
  "no-crypto-in-source": "neutral",
  "insufficient-data": "neutral",
};

const SEVERITY_STATUS: Record<Severity, StatusToken> = {
  red: "error",
  yellow: "warning",
  info: "info",
};

/** The one status token for a verdict. */
export function verdictStatus(verdict: Verdict): StatusToken {
  return VERDICT_STATUS[verdict];
}

/** The one status token for a finding severity. */
export function severityStatus(severity: Severity): StatusToken {
  return SEVERITY_STATUS[severity];
}

/**
 * The CSS custom property expressing a status token. `neutral` has no
 * support token: components render it with the default (neutral) palette.
 * This is the only place status color is expressed.
 */
export const STATUS_CSS_VAR: Record<StatusToken, string | undefined> = {
  error: "var(--color-status-error)",
  warning: "var(--color-status-warning)",
  success: "var(--color-status-success)",
  info: "var(--color-status-info)",
  neutral: undefined,
};
