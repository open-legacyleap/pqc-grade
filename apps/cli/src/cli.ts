#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// PQC Grade CLI (task 8.1; cli-interface spec).
//
// Commands:
//   pqcgrade scan <path> [options]   static scan of a local directory
//   pqcgrade snapshot refresh        explicit network refresh of the PQC snapshot
//   pqcgrade --version | --help
//
// Exit codes: 0 completed with no tripped gate, 1 a gate tripped,
// 2 usage error or invalid input, 3 internal failure. Diagnostics go to
// stderr. Local paths only: no cloning, fetching or downloading.

import { existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { VERSION } from "./version.js";
import { runScan, type SuppressionEntry } from "./lib/scan.js";
import { renderJsonReport } from "./lib/output/json.js";
import { renderMarkdownReport } from "./lib/output/markdown.js";
import { renderHtmlReport } from "./lib/output/html.js";
import { renderCbom } from "./lib/output/cbom.js";
import { writeBadge } from "./lib/output/badge.js";
import { evaluateVerdictGate, evaluateSeverityGate } from "./lib/evaluate/gates.js";
import { refreshSnapshot } from "./lib/libraries/refresh.js";
import type { Finding, Profile, ScanResult, VerdictValue } from "./types.js";

const PROFILES: readonly Profile[] = ["nist", "cnsa2"];
const RANKED = ["quantum-safe", "in-transition", "migration-owed", "not-started"] as const;

export interface CliIo {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

interface ScanOptions {
  path: string;
  profile: Profile;
  score: boolean;
  outDir: string;
  jsonPath: string | null;
  mdPath: string | null;
  htmlPath: string | null;
  cbomPath: string | null;
  badgePath: string | null;
  baselinePath: string | null;
  suppressionsPath: string | null;
  minVerdict: VerdictValue | null;
  failOn: "red" | "yellow" | null;
  strict: boolean;
  jsonStdout: boolean;
  quiet: boolean;
}

const USAGE = [
  "pqcgrade — PQC readiness scanner (static, offline)",
  "",
  "Usage:",
  "  pqcgrade scan <path> [options]",
  "  pqcgrade snapshot refresh",
  "  pqcgrade --version | --help",
  "  pqcgrade scan --help | snapshot --help",
  "",
  "Scan options:",
  "  --profile <nist|cnsa2>  Evaluation profile (default: nist)",
  "  --score                 Include the optional estimated score",
  "  --out-dir <dir>         Output directory (default: pqcgrade-out)",
  "  --json <path>           JSON report path (default: <out-dir>/report.json)",
  "  --md <path>             Markdown report path",
  "  --html <path>           HTML report path",
  "  --cbom <path>           CycloneDX 1.6 CBOM path",
  "  --badge <path>          Badge SVG path",
  "  --baseline <path>       Previous JSON result to compare against",
  "  --suppressions <path>   Suppressions file (JSON array of {rule, path, reason})",
  "  --min-verdict <verdict> Fail when the verdict ranks below the minimum",
  "  --fail-on <red|yellow>  Fail on unsuppressed findings of that severity",
  "  --strict                Fail on an unranked verdict (insufficient-data)",
  "  --json-stdout           Print the JSON result to stdout",
  "  --quiet                 Print only the verdict line",
  "",
  "Exit codes: 0 ok, 1 gate tripped, 2 usage error, 3 internal failure.",
  "",
].join("\n");

class UsageError extends Error {}

/** `--help`/`-h` anywhere in a subcommand's arguments asks for usage. */
function wantsHelp(argv: string[]): boolean {
  return argv.includes("--help") || argv.includes("-h");
}

function parseScanArgs(argv: string[]): ScanOptions {
  const opts: ScanOptions = {
    path: "",
    profile: "nist",
    score: false,
    outDir: "pqcgrade-out",
    jsonPath: null,
    mdPath: null,
    htmlPath: null,
    cbomPath: null,
    badgePath: null,
    baselinePath: null,
    suppressionsPath: null,
    minVerdict: null,
    failOn: null,
    strict: false,
    jsonStdout: false,
    quiet: false,
  };
  let i = 0;
  const needValue = (flag: string): string => {
    const value = argv[i + 1];
    if (value === undefined || value.startsWith("--")) {
      throw new UsageError(`${flag} requires a value`);
    }
    i += 1;
    return value;
  };
  while (i < argv.length) {
    const arg = argv[i] as string;
    switch (arg) {
      case "--profile": {
        const value = needValue(arg);
        if (!PROFILES.includes(value as Profile)) {
          throw new UsageError(`unknown profile '${value}'. Valid profiles: ${PROFILES.join(", ")}`);
        }
        opts.profile = value as Profile;
        break;
      }
      case "--score":
        opts.score = true;
        break;
      case "--out-dir":
        opts.outDir = needValue(arg);
        break;
      case "--json":
        opts.jsonPath = needValue(arg);
        break;
      case "--md":
        opts.mdPath = needValue(arg);
        break;
      case "--html":
        opts.htmlPath = needValue(arg);
        break;
      case "--cbom":
        opts.cbomPath = needValue(arg);
        break;
      case "--badge":
        opts.badgePath = needValue(arg);
        break;
      case "--baseline":
        opts.baselinePath = needValue(arg);
        break;
      case "--suppressions":
        opts.suppressionsPath = needValue(arg);
        break;
      case "--min-verdict": {
        const value = needValue(arg);
        if (!(RANKED as readonly string[]).includes(value)) {
          throw new UsageError(
            `unknown verdict '${value}'. Valid minimum verdicts: ${RANKED.join(", ")}`,
          );
        }
        opts.minVerdict = value as VerdictValue;
        break;
      }
      case "--fail-on": {
        const value = needValue(arg);
        if (value !== "red" && value !== "yellow") {
          throw new UsageError(`unknown --fail-on level '${value}'. Valid: red, yellow`);
        }
        opts.failOn = value;
        break;
      }
      case "--strict":
        opts.strict = true;
        break;
      case "--json-stdout":
        opts.jsonStdout = true;
        break;
      case "--quiet":
        opts.quiet = true;
        break;
      default:
        if (arg.startsWith("--")) {
          throw new UsageError(`unknown option '${arg}'`);
        }
        if (opts.path) {
          throw new UsageError(`unexpected argument '${arg}' (scan takes one path)`);
        }
        opts.path = arg;
    }
    i += 1;
  }
  if (!opts.path) {
    throw new UsageError("scan requires a path");
  }
  return opts;
}

/** Reject URLs and non-local paths (cli-interface: local paths only). */
function validateScanPath(path: string): void {
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(path) || path.startsWith("git@")) {
    throw new UsageError(
      `'${path}' looks like a URL. PQC Grade scans local paths only in v1 — it does not clone, fetch or download repositories.`,
    );
  }
  if (!existsSync(path)) {
    throw new UsageError(`scan path does not exist: '${path}'`);
  }
  if (!statSync(path).isDirectory()) {
    throw new UsageError(`scan path is not a directory: '${path}'`);
  }
}

function loadSuppressions(path: string): SuppressionEntry[] {
  if (!existsSync(path)) {
    throw new UsageError(`suppressions file does not exist: '${path}'`);
  }
  const parsed = JSON.parse(readFileSync(path, "utf8")) as unknown;
  if (!Array.isArray(parsed)) {
    throw new UsageError(`suppressions file must be a JSON array: '${path}'`);
  }
  return parsed as SuppressionEntry[];
}

function ensureDir(path: string): void {
  const dir = dirname(path);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

/** The main CLI entry. Returns the exit code. */
export async function main(argv: string[], io: CliIo): Promise<number> {
  const [command, ...rest] = argv;

  if (command === "--version" || command === "-v" || command === "version") {
    io.stdout(`pqcgrade ${VERSION}\n`);
    return 0;
  }
  if (command === "--help" || command === "-h" || command === "help" || command === undefined) {
    io.stdout(USAGE);
    return command === undefined ? 2 : 0;
  }

  if (command === "snapshot") {
    const [sub, ...subRest] = rest;
    if (sub === "--help" || sub === "-h") {
      io.stdout(USAGE);
      return 0;
    }
    if (sub !== "refresh") {
      io.stderr(`pqcgrade: unknown snapshot command '${sub ?? ""}'. Try 'pqcgrade snapshot refresh'.\n`);
      return 2;
    }
    void subRest;
    return runSnapshotRefresh(io);
  }

  if (command === "scan") {
    return runScanCommand(rest, io);
  }

  io.stderr(`pqcgrade: unknown command '${command}'. Run 'pqcgrade --help'.\n`);
  return 2;
}

async function runSnapshotRefresh(io: CliIo): Promise<number> {
  try {
    const result = await refreshSnapshot({ log: (line) => io.stdout(`${line}\n`) });
    return result.ok ? 0 : 1;
  } catch (err) {
    io.stderr(`pqcgrade: snapshot refresh failed: ${String(err)}\n`);
    return 3;
  }
}

function runScanCommand(argv: string[], io: CliIo): number {
  if (wantsHelp(argv)) {
    io.stdout(USAGE);
    return 0;
  }

  let opts: ScanOptions;
  try {
    opts = parseScanArgs(argv);
    validateScanPath(opts.path);
  } catch (err) {
    if (err instanceof UsageError) {
      io.stderr(`pqcgrade: ${err.message}\n`);
      return 2;
    }
    throw err;
  }

  let suppressions: SuppressionEntry[] | undefined;
  try {
    if (opts.suppressionsPath) suppressions = loadSuppressions(opts.suppressionsPath);
    if (opts.baselinePath && !existsSync(opts.baselinePath)) {
      io.stderr(`pqcgrade: baseline file does not exist: '${opts.baselinePath}'\n`);
      return 2;
    }
  } catch (err) {
    if (err instanceof UsageError) {
      io.stderr(`pqcgrade: ${err.message}\n`);
      return 2;
    }
    if (err instanceof SyntaxError) {
      io.stderr(`pqcgrade: invalid JSON in suppressions file: ${err.message}\n`);
      return 2;
    }
    throw err;
  }

  let result: ScanResult;
  let cbomFindings: Finding[] = [];
  try {
    const run = runScan({
      root: resolve(opts.path),
      profile: opts.profile,
      requestScore: opts.score,
      suppressions,
      baselinePath: opts.baselinePath ?? undefined,
    });
    result = run.result;
    cbomFindings = run.cbomFindings;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    // Suppression entries with missing reasons are invalid input.
    if (/missing a reason/.test(message)) {
      io.stderr(`pqcgrade: ${message}\n`);
      return 2;
    }
    io.stderr(`pqcgrade: scan failed: ${message}\n`);
    return 3;
  }

  // Write the requested outputs. Outputs are written before gates are
  // evaluated, so a tripped gate still leaves the reports on disk.
  try {
    const jsonPath = opts.jsonPath ?? join(opts.outDir, "report.json");
    ensureDir(jsonPath);
    writeFileSync(jsonPath, `${renderJsonReport(result)}\n`, "utf8");

    if (opts.mdPath) {
      ensureDir(opts.mdPath);
      writeFileSync(opts.mdPath, renderMarkdownReport(result), "utf8");
    }
    if (opts.htmlPath) {
      ensureDir(opts.htmlPath);
      writeFileSync(opts.htmlPath, renderHtmlReport(result), "utf8");
    }
    if (opts.cbomPath) {
      ensureDir(opts.cbomPath);
      // The CBOM documents the complete detection record, not only the
      // findings the profile raises (see CbomInput.findings).
      writeFileSync(opts.cbomPath, renderCbom(result, cbomFindings), "utf8");
    }
  } catch (err) {
    io.stderr(`pqcgrade: report write failed: ${String(err)}\n`);
    return 3;
  }

  // Badge: refusal rules apply; a badge failure never changes the exit code.
  if (opts.badgePath) {
    writeBadge(result, opts.badgePath, (message) => io.stderr(`pqcgrade: ${message}\n`));
  }

  // stdout: JSON, quiet, or the default summary.
  if (opts.jsonStdout) {
    io.stdout(`${renderJsonReport(result)}\n`);
  } else if (opts.quiet) {
    io.stdout(`${result.verdict.verdict}\n`);
  } else {
    io.stdout(summaryLine(result));
  }

  // Gates.
  if (opts.minVerdict) {
    const gate = evaluateVerdictGate(result.verdict.verdict, result.verdict.ranked, {
      minVerdict: opts.minVerdict,
      strict: opts.strict,
    });
    if (gate.warning) io.stderr(`pqcgrade: ${gate.warning}\n`);
    if (gate.tripped) {
      io.stderr(`pqcgrade: ${gate.message ?? "gate tripped"}\n`);
      return 1;
    }
  }
  if (opts.failOn) {
    const gate = evaluateSeverityGate(result.findings, { failOn: opts.failOn });
    if (gate.tripped) {
      io.stderr(`pqcgrade: ${gate.message ?? "severity gate tripped"}\n`);
      return 1;
    }
  }
  // An unranked insufficient-data verdict exits 0 unless strict.
  if (opts.strict && result.verdict.verdict === "insufficient-data") {
    io.stderr("pqcgrade: verdict is insufficient-data and --strict is set\n");
    return 1;
  }
  return 0;
}

function summaryLine(result: ScanResult): string {
  const lines = [
    `verdict: ${result.verdict.verdict} (profile: ${result.profile})`,
  ];
  if (result.verdict.reason) lines.push(`reason: ${result.verdict.reason}`);
  lines.push(
    `coverage: ${result.coverage.filesScanned}/${result.coverage.filesTotal} files scanned` +
      (result.coverage.scopeLimited ? " (scope-limited)" : "") +
      (result.coverage.uncoveredLanguages.length > 0
        ? `; uncovered: ${result.coverage.uncoveredLanguages.map((u) => u.language).join(", ")}`
        : ""),
  );
  lines.push(
    `findings: ${result.findings.length} (red ${result.findings.filter((f) => f.severity === "red").length}, yellow ${result.findings.filter((f) => f.severity === "yellow").length})`,
  );
  if (result.score) lines.push(`score: ${result.score.value}/100 (estimated)`);
  return `${lines.join("\n")}\n`;
}

// Entry point detection (resolves symlinks so the bin shim works).
const isMain = (() => {
  if (process.argv[1] === undefined) return false;
  try {
    return import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;
  } catch {
    return import.meta.url === pathToFileURL(process.argv[1]).href;
  }
})();

if (isMain) {
  main(process.argv.slice(2), {
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  }).then((code) => {
    process.exitCode = code;
  });
}