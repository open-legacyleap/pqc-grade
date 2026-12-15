// SPDX-License-Identifier: Apache-2.0
// Tree walk (design D9, crypto-inventory-scan spec).
//
// Safety by construction:
// - Files are read as data only; nothing is executed, imported or built.
// - Symlinks are resolved with realpath and refused when they leave the root.
// - Per-file size and total-byte caps bound the work.
// - Binary files are detected from content and skipped.
// - Deterministic ordering: entries are sorted by name at every level and the
//   final lists are sorted by relative path.
// - No process spawn, no network: only node:fs and node:path are used.

import {
  closeSync,
  lstatSync,
  openSync,
  readSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
} from "node:fs";
import { join, relative, sep } from "node:path";
import type { SkipReason } from "../types.js";

/** Default per-file cap: 1 MiB. Larger files are skipped, not read. */
export const DEFAULT_MAX_FILE_BYTES = 1_048_576;

/** Default total read budget: 64 MiB across the whole walk. */
export const DEFAULT_MAX_TOTAL_BYTES = 67_108_864;

/** Bytes inspected for binary detection. */
const BINARY_PROBE_BYTES = 8192;

/**
 * Directory names never descended into. Committed vendor trees (vendor/,
 * third_party/) are deliberately NOT ignored: they are scanned and discounted
 * by the path classifier instead.
 */
const DEFAULT_IGNORE_DIRS: readonly string[] = [
  ".git",
  ".hg",
  ".svn",
  "node_modules",
  "dist",
  "dist-test",
  ".npm-cache",
  "__pycache__",
  ".venv",
  "venv",
  ".tox",
  ".mypy_cache",
  ".pytest_cache",
  ".gradle",
  ".next",
  ".nuxt",
  "coverage",
  ".cache",
];

/** File names never scanned. */
const DEFAULT_IGNORE_FILES: readonly string[] = [".DS_Store", "Thumbs.db"];

export interface WalkOptions {
  /** Per-file size cap in bytes. Default 1 MiB. */
  maxFileBytes?: number;
  /** Total read budget in bytes. Default 64 MiB. */
  maxTotalBytes?: number;
  /** Extra directory names to ignore, on top of the defaults. */
  ignoreDirs?: string[];
  /** Extra file names to ignore, on top of the defaults. */
  ignoreFiles?: string[];
  /**
   * Candidate filter applied to every regular file (root-relative path).
   * Files outside the candidate set are excluded from totals and skips —
   * they were never part of the scan's consideration set. Default: all.
   */
  isCandidate?: (path: string) => boolean;
}

/** A file accepted by the walk. `path` is root-relative with POSIX separators. */
export interface WalkedFile {
  path: string;
  sizeBytes: number;
}

/** A file the walk encountered, whether or not it is a scan candidate. */
export interface EncounteredFile {
  path: string;
  candidate: boolean;
}

/** A file the walk refused, with the reason. */
export interface SkippedFile {
  path: string;
  reason: SkipReason;
}

export interface WalkResult {
  /** Canonical (realpath) scan root. */
  root: string;
  /** Accepted files, sorted by relative path. */
  files: WalkedFile[];
  /** Every regular file encountered (candidates and non-candidates), sorted.
   * Language detection uses this list so uncovered languages are detected by
   * extension even when no rules exist for them. */
  allFiles: EncounteredFile[];
  /** Skipped files, sorted by relative path. */
  skipped: SkippedFile[];
  /** Candidates considered: non-ignored regular files and symlinks to them. */
  totalCandidates: number;
  /** Bytes consumed against the total budget. */
  bytesUsed: number;
  /** True when the budget ended before all candidates were read. */
  budgetExhausted: boolean;
}

function toPosix(p: string): string {
  return p.split(sep).join("/");
}

function isBinary(buffer: Buffer): boolean {
  const len = Math.min(buffer.length, BINARY_PROBE_BYTES);
  for (let i = 0; i < len; i += 1) {
    if ((buffer[i] ?? 0) === 0) return true;
  }
  return false;
}

function readHead(fullPath: string, max: number): Buffer {
  const fd = openSync(fullPath, "r");
  try {
    const buf = Buffer.alloc(max);
    const bytes = readSync(fd, buf, 0, max, 0);
    return buf.subarray(0, bytes);
  } finally {
    closeSync(fd);
  }
}

/**
 * Walk a directory tree. Throws only for a missing or unreadable root;
 * individual file problems are recorded as skips, never thrown.
 */
export function walkTree(rootInput: string, options: WalkOptions = {}): WalkResult {
  const root = realpathSync(rootInput);
  const maxFileBytes = options.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES;
  const maxTotalBytes = options.maxTotalBytes ?? DEFAULT_MAX_TOTAL_BYTES;
  const ignoreDirs = new Set<string>([...DEFAULT_IGNORE_DIRS, ...(options.ignoreDirs ?? [])]);
  const ignoreFiles = new Set<string>([...DEFAULT_IGNORE_FILES, ...(options.ignoreFiles ?? [])]);
  const isCandidate = options.isCandidate ?? (() => true);

  const files: WalkedFile[] = [];
  const allFiles: EncounteredFile[] = [];
  const skipped: SkippedFile[] = [];
  let totalCandidates = 0;
  let bytesUsed = 0;
  let budgetExhausted = false;
  const visitedRealDirs = new Set<string>();

  function isInsideRoot(candidateReal: string): boolean {
    const rel = relative(root, candidateReal);
    if (rel === "") return true;
    return !rel.startsWith("..") && !rel.startsWith(sep) && !relative("/", rel).startsWith(sep);
  }

  function skip(path: string, reason: SkipReason): void {
    skipped.push({ path, reason });
  }

  function handleFile(fullPath: string, relPath: string, size: number): void {
    if (size > maxFileBytes) {
      skip(relPath, "size-cap");
      return;
    }
    let head: Buffer;
    try {
      head = readHead(fullPath, BINARY_PROBE_BYTES);
    } catch {
      skip(relPath, "read-error");
      return;
    }
    if (isBinary(head)) {
      skip(relPath, "binary");
      return;
    }
    if (bytesUsed + size > maxTotalBytes) {
      budgetExhausted = true;
      skip(relPath, "budget");
      return;
    }
    try {
      const content = readFileSync(fullPath);
      bytesUsed += content.length;
      files.push({ path: relPath, sizeBytes: content.length });
    } catch {
      skip(relPath, "read-error");
    }
  }

  function handleDir(dirAbs: string, relPrefix: string): void {
    let real: string;
    try {
      real = realpathSync(dirAbs);
    } catch {
      return;
    }
    if (visitedRealDirs.has(real)) return; // symlink cycle guard
    visitedRealDirs.add(real);

    let entries;
    try {
      entries = readdirSync(dirAbs, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

    for (const entry of entries) {
      const full = join(dirAbs, entry.name);
      const relPath = relPrefix === "" ? entry.name : `${relPrefix}/${entry.name}`;
      const lst = lstatSync(full);

      if (lst.isSymbolicLink()) {
        totalCandidates += 1;
        let target: string;
        try {
          target = realpathSync(full);
        } catch {
          skip(relPath, "symlink-outside-root"); // broken or unresolvable link
          continue;
        }
        if (!isInsideRoot(target)) {
          skip(relPath, "symlink-outside-root");
          continue;
        }
        const tstat = statSync(target);
        if (tstat.isDirectory()) {
          handleDir(target, relPath);
        } else if (tstat.isFile()) {
          const candidate = isCandidate(relPath);
          allFiles.push({ path: relPath, candidate });
          if (candidate) handleFile(target, relPath, tstat.size);
        } else {
          skip(relPath, "read-error");
        }
        continue;
      }

      if (entry.isDirectory()) {
        if (ignoreDirs.has(entry.name)) continue; // ignored: not a candidate
        handleDir(full, relPath);
        continue;
      }

      if (entry.isFile()) {
        if (ignoreFiles.has(entry.name)) continue;
        const candidate = isCandidate(relPath);
        allFiles.push({ path: relPath, candidate });
        if (!candidate) continue; // not part of the scan's consideration set
        totalCandidates += 1;
        handleFile(full, relPath, lst.size);
        continue;
      }

      // Special files (fifos, sockets, devices): not readable as data.
      totalCandidates += 1;
      skip(relPath, "read-error");
    }
  }

  handleDir(root, "");

  files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  allFiles.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  skipped.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));

  return { root, files, allFiles, skipped, totalCandidates, bytesUsed, budgetExhausted };
}