// SPDX-License-Identifier: Apache-2.0
// Delivery-safe access to the generated rules catalog (change
// expand-site-reference-and-samples, design D1/D2). No filesystem access.

import { RULES_DATA } from "./generated/rules";

export interface RuleCitation {
  document: string;
  section: string;
  edition: string;
  retrieved: string;
  url?: string;
}

export interface RuleEntry {
  id: string;
  surface: string;
  kind: string;
  severity?: string;
  weakness?: string;
  description: string;
  citation: RuleCitation;
}

export interface InventoryRuleEntry {
  id: string;
  algorithm: string;
  primitive: string;
  keyBits?: number;
  description: string;
  citation: RuleCitation;
}

export interface LanguageSupportEntry {
  language: string;
  extensions: string[];
  rulesAvailable: boolean;
  stretch?: boolean;
  passed?: boolean;
  details?: string;
}

export interface UncoveredLanguageEntry {
  language: string;
  extensions: string[];
}

export interface RulesData {
  ruleDataVersion: string;
  rules: RuleEntry[];
  inventoryRules: InventoryRuleEntry[];
  supported: LanguageSupportEntry[];
  uncovered: UncoveredLanguageEntry[];
  gateCheckedAt: string;
}

export function getRulesData(): RulesData {
  return RULES_DATA as unknown as RulesData;
}

export function getRuleIds(): Set<string> {
  return new Set(getRulesData().rules.map((rule) => rule.id));
}

export function ruleAnchor(id: string): string {
  return `rule-${id}`;
}
