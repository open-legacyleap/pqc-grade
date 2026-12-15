// SPDX-License-Identifier: Apache-2.0
// Release check: two gates.
//
// 1. Brand check: fails when the upstream product name appears anywhere in
//    the repository outside NOTICE and the THIRD_PARTY ledger (design D12).
//
// 2. Tarball parity (change pqcgrade-web-site, design D1): packs apps/cli
//    and asserts the published package still matches the pre-monorepo
//    contract — name, bin path, zero runtime dependencies, Apache-2.0, the
//    files whitelist contents, and byte-identical licence/attribution files
//    against the repository-root copies.
//
// The search term is assembled from parts so this script does not itself
// match. Planning artifacts under openspec/ are excluded: they discuss the
// rename and legitimately mention the upstream name (e.g. the proposal's
// release criteria). Everything that ships or runs must be clean.
//
// Attribution-header carve-out: ported files carry an Apache-2.0 attribution
// header (design D12, cli-interface spec: the header states Apache-2.0, names
// the upstream project and states it was modified). That header necessarily
// contains the upstream name. A leading comment block containing the marker
// "Portions of this file are derived from" is therefore treated as intentional
// attribution, not leakage; NOTICE and the ledger remain the authoritative
// record. Brand strings anywhere else still fail the check.

import { readdirSync, readFileSync, lstatSync, existsSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const PRODUCT = ["leap", "score"].join("");

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const cliDir = join(repoRoot, "apps", "cli");

// Directories never scanned (mechanical artifacts).
const SKIP_DIRS = new Set([
  ".git",
  "node_modules",
  "dist",
  "dist-test",
  ".npm-cache",
  ".scanner-compare",
  ".next",
  "out",
]);

// Files allowed to contain the upstream name.
const ALLOWED_FILES = new Set([
  "NOTICE",
  "THIRD_PARTY.md",
  "apps/cli/NOTICE",
  "apps/cli/THIRD_PARTY.md",
]);

// Directories allowed to contain the upstream name (planning artifacts).
const ALLOWED_DIRS = new Set(["openspec"]);

function isBinary(buffer) {
  const len = Math.min(buffer.length, 8000);
  for (let i = 0; i < len; i += 1) {
    if (buffer[i] === 0) return true;
  }
  return false;
}

// Compared against lowercased lines, so the marker is lowercased too.
const ATTRIBUTION_MARKER = "portions of this file are derived from";
const ATTRIBUTION_SCAN_LINES = 40;
const isCommentLine = (line) => /^\s*(\/\/|\*|\/\*|#)/.test(line);

/**
 * Line range of a leading attribution header block, or null. The block is the
 * contiguous run of comment lines around the attribution marker, near the top
 * of the file.
 */
function attributionHeaderRange(lines) {
  for (let i = 0; i < Math.min(lines.length, ATTRIBUTION_SCAN_LINES); i += 1) {
    if (!lines[i].includes(ATTRIBUTION_MARKER)) continue;
    let start = i;
    let end = i;
    while (start > 0 && isCommentLine(lines[start - 1])) start -= 1;
    while (end < lines.length - 1 && isCommentLine(lines[end + 1])) end += 1;
    return [start, end];
  }
  return null;
}

function walk(dir, out) {
  for (const entry of readdirSync(dir).sort()) {
    const full = join(dir, entry);
    const rel = relative(repoRoot, full);
    const first = rel.split(sep)[0];
    if (SKIP_DIRS.has(entry) || entry.endsWith(".tgz")) continue;
    // lstat: never follow symlinks (a broken link would crash the walk, and
    // a link into the repo would double-scan its target).
    let st;
    try {
      st = lstatSync(full);
    } catch {
      continue;
    }
    if (st.isSymbolicLink()) continue;
    if (st.isDirectory()) {
      walk(full, out);
    } else if (st.isFile()) {
      if (ALLOWED_FILES.has(rel)) continue;
      if (ALLOWED_DIRS.has(first)) continue;
      out.push({ full, rel });
    }
  }
}

const files = [];
walk(repoRoot, files);

const needle = PRODUCT.toLowerCase();
const hits = [];
let attributionMentions = 0;
for (const { full, rel } of files) {
  const buf = readFileSync(full);
  if (isBinary(buf)) continue;
  const text = buf.toString("utf8").toLowerCase();
  const lines = text.split("\n");
  const headerRange = attributionHeaderRange(lines);
  for (let i = 0; i < lines.length; i += 1) {
    if (!lines[i].includes(needle)) continue;
    if (headerRange && i >= headerRange[0] && i <= headerRange[1]) {
      attributionMentions += 1;
      continue;
    }
    hits.push(`${rel}:${i + 1}: ${lines[i].trim().slice(0, 120)}`);
  }
}

if (hits.length > 0) {
  console.error(
    `release-check: found ${hits.length} occurrence(s) of the upstream product name outside NOTICE, THIRD_PARTY.md and attribution headers:`,
  );
  for (const hit of hits) console.error(`  ${hit}`);
  process.exit(1);
}

console.log(
  `release-check: brand check clean (${files.length} files scanned; ${attributionMentions} attribution-header mention(s) excluded)`,
);

// ---------------------------------------------------------------------------
// Tarball parity (change pqcgrade-web-site, design D1 guard)
// ---------------------------------------------------------------------------

// Top-level entries the published package must contain, and nothing else.
// Mirrors the pre-monorepo package: dist/, data/, LICENSE, NOTICE,
// README.md, THIRD_PARTY.md (npm always adds package.json implicitly).
const EXPECTED_TOP_LEVEL = new Set([
  "dist",
  "data",
  "LICENSE",
  "NOTICE",
  "README.md",
  "THIRD_PARTY.md",
  "package.json",
]);

// Files that must be present inside the tarball.
const REQUIRED_FILES = [
  "dist/cli.js",
  "LICENSE",
  "NOTICE",
  "README.md",
  "THIRD_PARTY.md",
  "data/rules/config.json",
];

// Licence/attribution files kept byte-identical between the repository root
// and the package directory (npm packs only the workspace directory).
const SHARED_FILES = ["LICENSE", "NOTICE", "THIRD_PARTY.md"];

function fail(messages) {
  console.error("release-check: tarball parity FAILED:");
  for (const message of messages) console.error(`  ${message}`);
  process.exit(1);
}

function tarballParity() {
  const problems = [];

  const pkgPath = join(cliDir, "package.json");
  if (!existsSync(pkgPath)) {
    fail(["apps/cli/package.json is missing"]);
  }
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));

  if (pkg.name !== "pqcgrade") problems.push(`package name is "${pkg.name}", expected "pqcgrade"`);
  if (pkg.license !== "Apache-2.0") problems.push(`license is "${pkg.license}", expected "Apache-2.0"`);
  if (!pkg.bin || pkg.bin.pqcgrade !== "./dist/cli.js") {
    problems.push(`bin.pqcgrade is "${pkg.bin ? pkg.bin.pqcgrade : "missing"}", expected "./dist/cli.js"`);
  }
  if (pkg.dependencies && Object.keys(pkg.dependencies).length > 0) {
    problems.push(`package has runtime dependencies: ${Object.keys(pkg.dependencies).join(", ")}`);
  }
  if (pkg.private) problems.push("package is marked private and cannot be published");
  for (const entry of ["dist", "data", "LICENSE", "NOTICE", "README.md", "THIRD_PARTY.md"]) {
    if (!Array.isArray(pkg.files) || !pkg.files.includes(entry)) {
      problems.push(`files whitelist is missing "${entry}"`);
    }
  }

  // Byte-identical shared files between root and package.
  for (const name of SHARED_FILES) {
    const rootCopy = readFileSync(join(repoRoot, name));
    const pkgCopy = readFileSync(join(cliDir, name));
    if (!rootCopy.equals(pkgCopy)) {
      problems.push(`${name} differs between the repository root and apps/cli`);
    }
  }

  // Build if needed, then pack. --ignore-scripts keeps the check fast and
  // side-effect free; the explicit build below covers a clean checkout.
  if (!existsSync(join(cliDir, "dist", "cli.js"))) {
    execFileSync("npm", ["run", "build", "--cache", join(repoRoot, ".npm-cache")], {
      cwd: cliDir,
      stdio: "inherit",
    });
  }
  const packOutput = execFileSync(
    "npm",
    [
      "pack",
      "--dry-run",
      "--json",
      "--ignore-scripts",
      // Repo-local cache: a root-owned global cache would fail the pack with
      // EPERM; .npm-cache/ is gitignored.
      "--cache",
      join(repoRoot, ".npm-cache"),
    ],
    { cwd: cliDir, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  const packed = JSON.parse(packOutput);
  const entries = Array.isArray(packed) ? packed : [packed];
  if (entries.length !== 1) {
    problems.push(`npm pack produced ${entries.length} entries, expected 1`);
  } else {
    const paths = entries[0].files.map((file) => file.path);
    const topLevel = new Set(paths.map((path) => path.split("/")[0]));
    for (const entry of topLevel) {
      if (!EXPECTED_TOP_LEVEL.has(entry)) {
        problems.push(`tarball contains unexpected top-level entry "${entry}"`);
      }
    }
    for (const entry of EXPECTED_TOP_LEVEL) {
      if (!topLevel.has(entry)) {
        problems.push(`tarball is missing top-level entry "${entry}"`);
      }
    }
    for (const required of REQUIRED_FILES) {
      if (!paths.includes(required)) {
        problems.push(`tarball is missing required file "${required}"`);
      }
    }
  }

  if (problems.length > 0) fail(problems);
  console.log(
    `release-check: tarball parity OK (apps/cli packs as "${pkg.name}@${pkg.version}" with zero runtime dependencies)`,
  );
}

tarballParity();