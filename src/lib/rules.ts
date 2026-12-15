// SPDX-License-Identifier: Apache-2.0
// Declarative rule data loader (design D3, crypto-standards-data spec).
//
// Rules live in data/rules/*.json — patterns, algorithm normalization targets,
// severity, weakness kind and surface are data, reviewable against a citation
// without reading engine code. Every rule carries a citation; the loader fails
// on any uncited row. Callback-based algorithm derivation in the upstream pack
// became declarative specs (literal / capture+normalize / capture+cases /
// capture+map / prefix).

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { dataPath } from "./pkg-root.js";
import { citationProblems } from "./standards.js";
import { asymAlg, pqcAlg } from "./normalize.js";
import type { Citation, Use, WeaknessKind } from "../types.js";

/** Rule-level routing severity (upstream vocabulary), mapped to findings by the extractor. */
export type RuleSeverity = "quantum" | "pqc" | "red" | "yellow" | "info";

export interface RulePattern {
  source: string;
  flags: string;
}

/** How a rule derives its algorithm from the match. */
export type AlgorithmSpec =
  | { literal: string }
  | {
      from: "first-capture";
      normalize?: "asym" | "pqc";
      cases?: Array<[string, string]>;
      map?: Record<string, string>;
      default?: string;
    }
  | {
      from: "capture";
      group: number;
      normalize?: "asym" | "pqc";
      cases?: Array<[string, string]>;
      map?: Record<string, string>;
      default?: string;
    }
  | {
      from: "full-match";
      cases?: Array<[string, string]>;
      map?: Record<string, string>;
      default?: string;
    }
  | { prefix: string; from: "capture" | "first-capture"; group?: number };

/** How a rule derives its use from the match. */
export type UseSpec =
  | { literal: Use }
  | { from: "full-match" | "first-capture"; cases: Array<[string, Use]>; default: Use };

export interface DetectionRule {
  id: string;
  /** File surface the rule applies to; "any" = every scanned text file except TLS/SSH lists. */
  surface: string;
  kind: string;
  severity: RuleSeverity;
  weakness?: WeaknessKind;
  pattern: RulePattern;
  algorithm: AlgorithmSpec;
  use?: UseSpec;
  /** Multi-emit rules list several algorithms; the extractor expands them. */
  multi?: "tls-groups" | "tls-ciphers-kex" | "ssh-algorithms" | "weak-ciphers";
  /** Token scan for weak-ciphers rules: every weak token on the directive line. */
  tokenPattern?: EnginePattern;
  /** MD5/SHA-1 rules fire only with a security context nearby. */
  context?: "security";
  description: string;
  citation: Citation;
}

export interface InventoryRule {
  id: string;
  algorithm: string;
  primitive: string;
  key_bits?: number;
  pattern: RulePattern;
  description: string;
  citation: Citation;
}

export interface EnginePattern {
  source: string;
  flags: string;
}

export interface EngineConstants {
  description: string;
  ruleDataVersion: string;
  limits: { lineMaxLength: number; contextWindow: number; enclosingDeclLookback: number };
  securityContext: EnginePattern;
  nonSecurityContext: EnginePattern;
  rsaNear: EnginePattern;
  hybridCodeSource: EnginePattern;
  hybridGroup: EnginePattern;
  hybridKexComponents: string[];
  hybridLineExempt: string[];
  configSelected: EnginePattern;
  cbomFile: EnginePattern;
  cbomContent: EnginePattern;
  notAName: string[];
  declarations: Record<string, string[]>;
  commentPrefixes: Record<string, string[]>;
}

export interface RuleData {
  rules: DetectionRule[];
  inventory: InventoryRule[];
  engine: EngineConstants;
}

let cached: RuleData | null = null;
const regexCache = new Map<string, RegExp>();
const caseCache = new Map<string, RegExp>();

export function compileRulePattern(p: RulePattern): RegExp {
  const key = `${p.source}\u0000${p.flags}`;
  let re = regexCache.get(key);
  if (!re) {
    // The global flag would make exec stateful; the engine matches per line.
    const flags = p.flags.replace(/g/g, "");
    re = new RegExp(p.source, flags);
    regexCache.set(key, re);
  }
  return re;
}

function compileCase(source: string): RegExp {
  let re = caseCache.get(source);
  if (!re) {
    re = new RegExp(source, "i");
    caseCache.set(source, re);
  }
  return re;
}

function readRulesDir(): string {
  return dataPath("rules");
}

/** Validation problems for one rule; empty means valid. Exported for tests. */
export function ruleProblems(rule: DetectionRule, where: string): string[] {
  const problems: string[] = [];
  if (typeof rule.id !== "string" || rule.id.trim() === "") problems.push(`${where}: missing id`);
  if (typeof rule.surface !== "string" || rule.surface.trim() === "") problems.push(`${where}: missing surface`);
  if (!["quantum", "pqc", "red", "yellow", "info"].includes(rule.severity)) {
    problems.push(`${where}: invalid severity '${rule.severity}'`);
  }
  try {
    compileRulePattern(rule.pattern);
  } catch (err) {
    problems.push(`${where}: pattern does not compile (${String(err)})`);
  }
  if (rule.multi === "weak-ciphers" && !rule.tokenPattern) {
    problems.push(`${where}: weak-ciphers rule without tokenPattern`);
  }
  if (rule.tokenPattern) {
    try {
      compileRulePattern(rule.tokenPattern);
    } catch (err) {
      problems.push(`${where}: tokenPattern does not compile (${String(err)})`);
    }
  }
  problems.push(...citationProblems(rule.citation, where));
  return problems;
}

/** Validation problems for one inventory rule; empty means valid. */
export function inventoryRuleProblems(rule: InventoryRule, where: string): string[] {
  const problems: string[] = [];
  if (typeof rule.id !== "string" || rule.id.trim() === "") problems.push(`${where}: missing id`);
  if (typeof rule.algorithm !== "string" || rule.algorithm.trim() === "") {
    problems.push(`${where}: missing algorithm`);
  }
  try {
    compileRulePattern(rule.pattern);
  } catch (err) {
    problems.push(`${where}: pattern does not compile (${String(err)})`);
  }
  problems.push(...citationProblems(rule.citation, where));
  return problems;
}

/** Load and fully validate the rule data. Throws on any problem. */
export function loadRules(): RuleData {
  if (cached) return cached;
  const dir = readRulesDir();
  const rules: DetectionRule[] = [];
  const inventory: InventoryRule[] = [];
  let engine: EngineConstants | null = null;

  for (const file of readdirSync(dir).sort()) {
    if (!file.endsWith(".json")) continue;
    const path = join(dir, file);
    const data = JSON.parse(readFileSync(path, "utf8")) as {
      rules?: Array<Record<string, unknown>>;
    };
    if (file === "engine.json") {
      engine = data as unknown as EngineConstants;
      continue;
    }
    for (const raw of data.rules ?? []) {
      if (file === "inventory.json") {
        const rule = raw as unknown as InventoryRule;
        const problems = inventoryRuleProblems(rule, `${file} ${rule.id ?? "?"}`);
        if (problems.length > 0) {
          throw new Error(`Rule data failed validation:\n- ${problems.join("\n- ")}`);
        }
        inventory.push(rule);
      } else {
        const rule = raw as unknown as DetectionRule;
        const problems = ruleProblems(rule, `${file} ${rule.id ?? "?"}`);
        if (problems.length > 0) {
          throw new Error(`Rule data failed validation:\n- ${problems.join("\n- ")}`);
        }
        rules.push(rule);
      }
    }
  }

  if (engine === null) throw new Error("Rule data: engine.json missing");

  // Duplicate ids are a data error.
  const seen = new Set<string>();
  for (const rule of [...rules, ...inventory]) {
    if (seen.has(rule.id)) throw new Error(`Rule data: duplicate rule id '${rule.id}'`);
    seen.add(rule.id);
  }

  cached = { rules, inventory, engine };
  return cached;
}

/** Rules applicable to a file surface (stable order, file order preserved). */
export function rulesForSurface(data: RuleData, surface: string): DetectionRule[] {
  return data.rules.filter((rule) => {
    if (rule.surface === surface) return true;
    if (rule.surface !== "any") return false;
    // "any" rules run on source and generic configuration, not on TLS/SSH lists.
    return surface !== "tls-config" && surface !== "ssh-config";
  });
}

/** First defined, non-empty capture group (alternations capture into different groups). */
export function firstCapture(m: RegExpExecArray): string {
  return m.slice(1).find((x) => x != null && x !== "") ?? m[0];
}

function applyNormalize(normalize: "asym" | "pqc", token: string): string {
  return normalize === "asym" ? asymAlg(token) : pqcAlg(token);
}

/** Resolve a rule's algorithm from a match. Returns "" when nothing is derivable. */
export function resolveAlgorithm(spec: AlgorithmSpec, m: RegExpExecArray): string {
  if ("literal" in spec) return spec.literal;
  if ("prefix" in spec) {
    const value =
      spec.from === "capture" ? (m[spec.group ?? 1] ?? "") : firstCapture(m);
    return `${spec.prefix}${value}`;
  }
  const value =
    spec.from === "first-capture"
      ? firstCapture(m)
      : spec.from === "capture"
        ? (m[spec.group] ?? "")
        : m[0];
  if ("normalize" in spec && spec.normalize) return applyNormalize(spec.normalize, value);
  if ("cases" in spec && spec.cases) {
    for (const [caseSource, algorithm] of spec.cases) {
      if (compileCase(caseSource).test(value)) return algorithm;
    }
  }
  if ("map" in spec && spec.map) return spec.map[value] ?? spec.default ?? "";
  return spec.default ?? "";
}

/** Resolve a rule's use from a match. */
export function resolveUse(spec: UseSpec | undefined, m: RegExpExecArray): Use {
  if (!spec) return "unclassified";
  if ("literal" in spec) return spec.literal;
  const value = spec.from === "full-match" ? m[0] : firstCapture(m);
  for (const [caseSource, use] of spec.cases) {
    if (compileCase(caseSource).test(value)) return use;
  }
  return spec.default;
}

/** Compiled engine constant by name. */
export function engineRegex(data: RuleData, name: keyof EngineConstants): RegExp {
  const pattern = data.engine[name] as EnginePattern;
  return compileRulePattern(pattern);
}