// SPDX-License-Identifier: Apache-2.0
// Delivery-safe access to the generated standards catalog (change
// expand-site-reference-and-samples, design D1/D3). No filesystem access.

import { STANDARDS_DATA } from "./generated/standards";

export interface StandardsCitation {
  document: string;
  section: string;
  edition: string;
  retrieved: string;
  url?: string;
}

export interface EditionEntry {
  id: string;
  title: string;
  edition: string;
  verification: "verified" | "unverified";
  retrieved: string;
  url?: string;
  note?: string;
}

export interface StatusRow {
  algorithm: string;
  family: string;
  quantumVulnerable: boolean;
  standardClass: string;
  status: string;
  citation: StandardsCitation;
}

export interface ProfileTable {
  profile: string;
  description: string;
  category5?: { description: string; parameterSets: string[]; citation: StandardsCitation };
  rows: StatusRow[];
}

export interface StrengthRule {
  id: string;
  weakness: string;
  severity: string;
  algorithms: string[];
  profiles: string[];
  note: string;
  citation: StandardsCitation;
}

export interface ScoringData {
  description: string;
  highReadinessThreshold: number;
  highReadinessRationale: string;
  scoreCapWhenExposureZero: { constant: number; rationale: string };
  weights: Record<string, number>;
  weightsNote: string;
}

export interface StandardsData {
  version: string;
  editions: EditionEntry[];
  profiles: Record<"nist" | "cnsa2", ProfileTable>;
  strengthRules: StrengthRule[];
  scoring: ScoringData;
  snapshot: { version: string; dataDate: string; generatedAt: string; stale: boolean };
}

export function getStandardsData(): StandardsData {
  return STANDARDS_DATA as unknown as StandardsData;
}

export function editionAnchor(id: string): string {
  return `edition-${id}`;
}

export function statusAnchor(profile: "nist" | "cnsa2" | string, algorithm: string): string {
  return `status-${profile}-${algorithm.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

/**
 * Maps a citation document string to a pinned-edition anchor when the
 * edition catalog defines it; returns undefined otherwise so callers render
 * plain text instead of a dead link.
 */
export function editionIdForDocument(document: string): string | undefined {
  const data = getStandardsData();
  const normalized = document.trim().toLowerCase();
  for (const edition of data.editions) {
    if (edition.title.toLowerCase().startsWith(normalized)) return edition.id;
  }
  return undefined;
}
