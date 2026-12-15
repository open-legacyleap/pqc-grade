// SPDX-License-Identifier: Apache-2.0
// Type declarations for the pure reference-manifest helpers (build tooling).

export interface Citation {
  document: string;
  section: string;
  edition: string;
  retrieved: string;
  url?: string;
}

export interface RuleRow {
  id: string;
  surface: string;
  kind: string;
  severity?: string;
  weakness?: string;
  description: string;
  citation: Citation;
}

export interface InventoryRuleRow {
  id: string;
  algorithm: string;
  primitive: string;
  keyBits?: number;
  description: string;
  citation: Citation;
}

export interface RulesData {
  ruleDataVersion: string;
  rules: RuleRow[];
  inventoryRules: InventoryRuleRow[];
  supported: {
    language: string;
    extensions: string[];
    rulesAvailable: boolean;
    stretch?: boolean;
    passed?: boolean;
    details?: string;
  }[];
  uncovered: { language: string; extensions: string[] }[];
  gateCheckedAt: string;
}

export interface StandardsData {
  version: string;
  editions: {
    id: string;
    title: string;
    edition: string;
    verification: string;
    retrieved: string;
    url?: string;
    note?: string;
  }[];
  profiles: Record<
    "nist" | "cnsa2",
    {
      profile: string;
      description: string;
      category5?: { description: string; parameterSets: string[]; citation: Citation };
      rows: {
        algorithm: string;
        family: string;
        quantumVulnerable: boolean;
        standardClass: string;
        status: string;
        citation: Citation;
      }[];
    }
  >;
  strengthRules: {
    id: string;
    weakness: string;
    severity: string;
    algorithms: string[];
    profiles: string[];
    note: string;
    citation: Citation;
  }[];
  scoring: {
    description: string;
    highReadinessThreshold: number;
    highReadinessRationale: string;
    scoreCapWhenExposureZero: { constant: number; rationale: string };
    weights: Record<string, number>;
    weightsNote: string;
  };
  snapshot: { version: string; dataDate: string; generatedAt: string; stale: boolean };
}

export function buildRulesData(raw: unknown): RulesData;
export function buildRulesManifestSource(data: RulesData): string;
export function buildStandardsData(raw: unknown): StandardsData;
export function buildStandardsManifestSource(data: StandardsData): string;
