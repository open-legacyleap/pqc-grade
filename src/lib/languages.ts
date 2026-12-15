// SPDX-License-Identifier: Apache-2.0
// File-surface and language mapping (data/rules/languages.json).
//
// The mapping logic follows the upstream reference's familyOf (ported as
// data-plus-loader per design D3): paths resolve to the rule family that
// applies and the language used for uncovered-language disclosure.

import { readFileSync } from "node:fs";
import { dataPath } from "./pkg-root.js";

/** Non-source surfaces with their own rule families. */
export type Surface = "ssh-config" | "tls-config" | "iac" | "config";

export interface LanguageInfo {
  /** Rule family for source languages (java, js, py, go, csharp, rust, …); null for config surfaces. */
  family: string | null;
  /** Language name for coverage disclosure; null for config surfaces. */
  language: string | null;
  /** Non-source surface when the file is a config-type file. */
  surface: Surface | null;
}

interface SurfacePatterns {
  baseName?: string;
  path?: string;
  pathExtensions?: string[];
}

interface LanguagesData {
  sourceLanguages: Record<string, { extensions: string[]; rulesAvailable: boolean; stretch?: boolean }>;
  uncoveredLanguages: Record<string, string[]>;
  surfacePatterns: Record<Surface, SurfacePatterns>;
  configExtensions: string[];
  configBaseNames: string[];
  skipSourcePatterns: string[];
  nonCodeExtensions: string[];
  binaryExtensions: string[];
  lockfileNames: string[];
  keyMaterialExtensions: string[];
  keystoreExtensions: string[];
}

let cached: LanguagesData | null = null;
const regexCache = new Map<string, RegExp>();

function load(): LanguagesData {
  if (cached) return cached;
  cached = JSON.parse(readFileSync(dataPath("rules", "languages.json"), "utf8")) as LanguagesData;
  return cached;
}

function re(pattern: string): RegExp {
  let r = regexCache.get(pattern);
  if (!r) {
    r = new RegExp(pattern);
    regexCache.set(pattern, r);
  }
  return r;
}

function extensionOf(base: string): string {
  return base.includes(".") ? (base.slice(base.lastIndexOf(".") + 1) ?? "") : "";
}

/** Resolve a repo-relative path to its rule family, language and surface. */
export function languageOf(path: string): LanguageInfo {
  const data = load();
  const p = path.toLowerCase();
  const base = p.split("/").pop() ?? p;
  const ext = extensionOf(base);

  // Non-source surfaces first (they own the file before source rules would).
  const ssh = data.surfacePatterns["ssh-config"];
  if (
    (ssh.baseName && re(ssh.baseName).test(base)) ||
    (ssh.path && re(ssh.path).test(p))
  ) {
    return { family: "ssh-config", language: null, surface: "ssh-config" };
  }
  const tls = data.surfacePatterns["tls-config"];
  if (
    (tls.baseName && re(tls.baseName).test(base)) ||
    (tls.path && re(tls.path).test(p))
  ) {
    return { family: "tls-config", language: null, surface: "tls-config" };
  }
  const iac = data.surfacePatterns.iac;
  const iacPathHit =
    iac.path && re(iac.path).test(p) && ext !== "" && (iac.pathExtensions ?? []).includes(ext);
  if (
    (iac.baseName && re(iac.baseName).test(base)) ||
    iacPathHit
  ) {
    return { family: "iac", language: null, surface: "iac" };
  }

  // Source languages.
  for (const [language, info] of Object.entries(data.sourceLanguages)) {
    if (info.extensions.includes(ext)) {
      if (data.skipSourcePatterns.some((pattern) => re(pattern).test(base))) {
        return { family: null, language: null, surface: null };
      }
      return { family: language, language, surface: null };
    }
  }

  // Detected but uncovered languages.
  for (const [language, extensions] of Object.entries(data.uncoveredLanguages)) {
    if (extensions.includes(ext)) {
      return { family: null, language, surface: null };
    }
  }

  // Generic configuration files.
  if (data.configExtensions.includes(ext) || data.configBaseNames.includes(base)) {
    return { family: "config", language: null, surface: "config" };
  }

  return { family: null, language: null, surface: null };
}

/** True when the path names committed key or certificate material. */
export function isKeyMaterialPath(path: string): boolean {
  const data = load();
  const base = (path.toLowerCase().split("/").pop() ?? path.toLowerCase());
  const ext = extensionOf(base);
  return data.keyMaterialExtensions.includes(ext) || data.keystoreExtensions.includes(ext);
}

/** True when the path names a keystore (opaque, no parse attempt). */
export function isKeystorePath(path: string): boolean {
  const data = load();
  const base = (path.toLowerCase().split("/").pop() ?? path.toLowerCase());
  return data.keystoreExtensions.includes(extensionOf(base));
}

/** True when the path is a binary or non-code file that is never a scan candidate. */
export function isNonCandidatePath(path: string): boolean {
  const data = load();
  const base = (path.toLowerCase().split("/").pop() ?? path.toLowerCase());
  const ext = extensionOf(base);
  if (data.binaryExtensions.includes(ext) && !data.keystoreExtensions.includes(ext)) return true;
  if (data.lockfileNames.includes(base)) return true;
  if (data.nonCodeExtensions.includes(ext)) return true;
  return false;
}

/** Languages that have rule data available (before fixture gating). */
export function languagesWithRules(): string[] {
  const data = load();
  return Object.entries(data.sourceLanguages)
    .filter(([, info]) => info.rulesAvailable)
    .map(([language]) => language)
    .sort();
}

/** Stretch languages (enabled only when their fixture gate passes). */
export function stretchLanguages(): string[] {
  const data = load();
  return Object.entries(data.sourceLanguages)
    .filter(([, info]) => info.rulesAvailable && info.stretch === true)
    .map(([language]) => language)
    .sort();
}