// SPDX-License-Identifier: Apache-2.0
// Coverage accounting (design D11, crypto-inventory-scan spec).
//
// Coverage is part of the result model, not render-time prose: every scan
// result states files scanned out of candidates, skipped files with reasons,
// scope limitation, uncovered languages and the not-examined surfaces.

import {
  DISCOUNTED_PATH_CLASSES,
  NOT_EXAMINED_SURFACES,
  type Coverage,
  type SkipReason,
} from "../types.js";
import { classifyPath } from "./pathclass.js";
import { languageOf } from "./languages.js";
import type { EncounteredFile, SkippedFile, WalkedFile } from "./walk.js";

/**
 * Reasons that represent a coverage gap: the file was a candidate but went
 * unread. Intentional exclusions (binary content, ignore rules, links that
 * leave the root) are not gaps.
 */
const GAP_REASONS: ReadonlySet<SkipReason> = new Set<SkipReason>(["size-cap", "budget", "read-error"]);

export interface CoverageInput {
  /** Files the walk accepted and scanned. */
  files: WalkedFile[];
  /** Every regular file the walk encountered (candidates and non-candidates).
   * Language detection runs over this list so uncovered languages are
   * detected by extension even when no rules exist for them. */
  allFiles: EncounteredFile[];
  /** Files the walk skipped, with reasons. */
  skipped: SkippedFile[];
  /** Candidates considered by the walk. */
  totalCandidates: number;
  /** Languages whose rules are enabled (loaded and past the fixture gate). */
  enabledLanguages: ReadonlySet<string>;
}

/** Build the coverage section of a scan result. */
export function buildCoverage(input: CoverageInput): Coverage {
  const byReason = new Map<SkipReason, number>();
  for (const s of input.skipped) {
    byReason.set(s.reason, (byReason.get(s.reason) ?? 0) + 1);
  }

  // Detected source languages (outside vendored paths): the full language
  // profile, enabled or not. Uncovered ones are those without enabled rules.
  // Links that leave the root are not part of the tree's language profile.
  const detected = new Map<string, number>();
  const uncovered = new Map<string, number>();
  for (const { path } of input.allFiles) {
    const info = languageOf(path);
    if (info.language === null) continue;
    if (classifyPath(path) === "vendored") continue;
    detected.set(info.language, (detected.get(info.language) ?? 0) + 1);
    if (!input.enabledLanguages.has(info.language)) {
      uncovered.set(info.language, (uncovered.get(info.language) ?? 0) + 1);
    }
  }

  // Scope-limited: any unread core or non-core candidate (a gap reason on a
  // non-discounted path). Discounted-only gaps are reported but do not limit
  // scope.
  let unreadCandidates = 0;
  let scopeLimited = false;
  for (const s of input.skipped) {
    if (!GAP_REASONS.has(s.reason)) continue;
    unreadCandidates += 1;
    if (!DISCOUNTED_PATH_CLASSES.includes(classifyPath(s.path))) {
      scopeLimited = true;
    }
  }

  return {
    filesTotal: input.totalCandidates,
    filesScanned: input.files.length,
    skipped: [...byReason.entries()]
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => a.reason.localeCompare(b.reason)),
    scopeLimited,
    unreadCandidates,
    detectedLanguages: [...detected.entries()]
      .map(([language, fileCount]) => ({ language, fileCount }))
      .sort((a, b) => a.language.localeCompare(b.language)),
    uncoveredLanguages: [...uncovered.entries()]
      .map(([language, fileCount]) => ({ language, fileCount }))
      .sort((a, b) => a.language.localeCompare(b.language)),
    notExamined: [...NOT_EXAMINED_SURFACES],
  };
}