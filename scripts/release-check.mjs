// SPDX-License-Identifier: Apache-2.0
// Release check: fails when the upstream product name appears anywhere in the
// repository outside NOTICE and the THIRD_PARTY ledger (design D12).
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

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const PRODUCT = ["leap", "score"].join("");

const repoRoot = fileURLToPath(new URL("..", import.meta.url));

// Directories never scanned (mechanical artifacts).
const SKIP_DIRS = new Set([
  ".git",
  "node_modules",
  "dist",
  "dist-test",
  ".npm-cache",
  ".scanner-compare",
]);

// Files allowed to contain the upstream name.
const ALLOWED_FILES = new Set(["NOTICE", "THIRD_PARTY.md"]);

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
    const st = statSync(full);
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
  `release-check: clean (${files.length} files scanned; ${attributionMentions} attribution-header mention(s) excluded)`,
);