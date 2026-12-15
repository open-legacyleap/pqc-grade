// SPDX-License-Identifier: Apache-2.0
// Site boundary check (change pqcgrade-web-site, design D6, task 4.1).
//
// The site's served dependency graph must never reach CLI source code, and
// must never import filesystem or child-process APIs outside build tooling.
// This check analyses the site's served sources (apps/site/{app,components,
// lib}, excluding test files — tests and scripts/ are build tooling, not
// served code) and fails on:
//
//   node-io    any import of fs, node:fs, fs/promises, child_process, or
//              their node: forms, in any import kind (type-only included:
//              a type-only filesystem import has no legitimate use here)
//   cli-reach  any non-type-only import of the CLI package ("pqcgrade") or
//              any relative path resolving into apps/cli. Type-only imports
//              of CLI types are allowed — they are erased before serving.
//
// Usage: tsx tooling/checks/site-boundary.ts [dir]
// (defaults to apps/site). Exports scanDir for the site's test suite.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { isAbsolute, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export interface Violation {
  file: string;
  line: number;
  rule: "node-io" | "cli-reach";
  specifier: string;
}

const FORBIDDEN_NODE_MODULES = new Set([
  "fs",
  "node:fs",
  "fs/promises",
  "node:fs/promises",
  "child_process",
  "node:child_process",
]);

const CLI_PACKAGE = "pqcgrade";

const repoRoot = fileURLToPath(new URL("../..", import.meta.url));
const siteDir = join(repoRoot, "apps", "site");

function collectSources(dir: string, out: string[]): void {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  for (const entry of entries.sort()) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (entry === "node_modules" || entry === ".next" || entry === "out") continue;
      collectSources(full, out);
    } else if (/\.(ts|tsx)$/.test(entry) && !/\.test\.(ts|tsx)$/.test(entry)) {
      out.push(full);
    }
  }
}

/** Resolves a relative specifier to an absolute path, or null. */
function resolveRelative(fromFile: string, specifier: string): string | null {
  if (!specifier.startsWith(".")) return null;
  return resolve(join(fromFile, ".."), specifier);
}

function isInsideCli(resolved: string): boolean {
  const cliDir = join(repoRoot, "apps", "cli");
  return resolved === cliDir || resolved.startsWith(cliDir + sep);
}

/**
 * Scans a directory tree for boundary violations. Returns one violation
 * per offending import line.
 */
export function scanDir(dir: string): Violation[] {
  const sources: string[] = [];
  collectSources(dir, sources);
  const violations: Violation[] = [];

  for (const file of sources) {
    const lines = readFileSync(file, "utf8").split("\n");
    let statementIsTypeOnly = false;
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const trimmed = line.trim();

      // Track statement-level type-only imports across multi-line imports.
      if (/^import\s+type\s/.test(trimmed)) statementIsTypeOnly = true;
      const hasInlineTypeSpecifier = /^import\s*\{[^}]*\btype\s/.test(trimmed);

      const match =
        /(?:\bfrom|require\(|\bimport\()\s*["']([^"']+)["']/.exec(line) ??
        /^import\s+["']([^"']+)["']/.exec(line);
      if (!match) {
        // A line that neither continues an import nor opens one ends any
        // pending type-only statement.
        if (trimmed !== "" && !/^\s*(\/\/|\/\*|\*)/.test(trimmed)) statementIsTypeOnly = false;
        continue;
      }

      const specifier = match[1];
      const typeOnly = statementIsTypeOnly || hasInlineTypeSpecifier;
      statementIsTypeOnly = false;

      if (FORBIDDEN_NODE_MODULES.has(specifier)) {
        violations.push({ file, line: i + 1, rule: "node-io", specifier });
        continue;
      }

      const isCliPackage =
        specifier === CLI_PACKAGE || specifier.startsWith(CLI_PACKAGE + "/");
      const resolved = resolveRelative(file, specifier);
      const reachesCli = resolved !== null && isInsideCli(resolved);

      if ((isCliPackage || reachesCli) && !typeOnly) {
        violations.push({ file, line: i + 1, rule: "cli-reach", specifier });
      }
    }
  }

  return violations;
}

function main(): void {
  const dir = process.argv[2] ? resolve(process.argv[2]) : siteDir;
  const violations = scanDir(dir);
  if (violations.length > 0) {
    console.error(`site-boundary: ${violations.length} violation(s):`);
    for (const v of violations) {
      console.error(`  ${v.file}:${v.line}: [${v.rule}] imports "${v.specifier}"`);
    }
    console.error(
      "site-boundary: the served graph must not reach CLI code or import fs/child_process.",
    );
    process.exit(1);
  }
  console.log(`site-boundary: clean (${dir})`);
}

// Only run main when executed directly (tsx), not when imported by tests.
const invokedPath = process.argv[1];
if (invokedPath && resolve(invokedPath) === fileURLToPath(import.meta.url)) {
  main();
}
