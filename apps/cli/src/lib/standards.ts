// SPDX-License-Identifier: Apache-2.0
// Loader and validator for the cited standards data (data/standards/).
//
// The crypto-standards-data spec requires every status row, strength rule and
// edition pin to carry a citation naming document, section, edition and
// retrieval date, and the test suite must fail when any row lacks one. The
// validation here is the single implementation of that check; the tests plant
// uncited rows to prove it fails.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { dataPath } from "./pkg-root.js";
import type {
  Citation,
  EditionPin,
  Profile,
  ScoringData,
  StatusRow,
  StrengthRule,
} from "../types.js";

export interface StandardsData {
  /** Data version from editions.json. */
  version: string;
  editions: EditionPin[];
  status: Record<Profile, StatusRow[]>;
  strengthRules: StrengthRule[];
  scoring: ScoringData;
}

interface RawEditionsFile {
  version: string;
  editions: EditionPin[];
}

interface RawStatusFile {
  profile: Profile;
  rows: StatusRow[];
}

interface RawStrengthFile {
  rules: StrengthRule[];
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function readJson<T>(dir: string, file: string): T {
  return JSON.parse(readFileSync(join(dir, file), "utf8")) as T;
}

/**
 * Validate a citation. Returns a list of problems; empty means valid.
 * `where` names the row for error messages.
 */
export function citationProblems(citation: Citation | undefined, where: string): string[] {
  const problems: string[] = [];
  if (citation === undefined || citation === null) {
    return [`${where}: missing citation`];
  }
  for (const field of ["document", "section", "edition", "retrieved"] as const) {
    const value = citation[field];
    if (typeof value !== "string" || value.trim().length === 0) {
      problems.push(`${where}: citation.${field} is empty`);
    }
  }
  if (
    typeof citation.retrieved === "string" &&
    citation.retrieved.trim().length > 0 &&
    !DATE_RE.test(citation.retrieved)
  ) {
    problems.push(`${where}: citation.retrieved '${citation.retrieved}' is not YYYY-MM-DD`);
  }
  return problems;
}

/**
 * Validate the whole standards dataset. Returns a list of problems naming
 * every offending row; empty means the data is shippable per the citation
 * requirement.
 */
export function standardsProblems(data: StandardsData): string[] {
  const problems: string[] = [];
  for (const edition of data.editions) {
    if (typeof edition.id !== "string" || edition.id.trim() === "") {
      problems.push(`editions: pin without id`);
    }
    if (typeof edition.title !== "string" || edition.title.trim() === "") {
      problems.push(`editions: pin ${edition.id ?? "?"} without title`);
    }
    if (typeof edition.edition !== "string" || edition.edition.trim() === "") {
      problems.push(`editions: pin ${edition.id ?? "?"} without a pinned edition`);
    }
    if (typeof edition.url !== "string" || edition.url.trim() === "") {
      problems.push(`editions: pin ${edition.id ?? "?"} without a document URL`);
    }
    if (edition.verification !== "verified" && edition.verification !== "unverified") {
      problems.push(`editions: pin ${edition.id ?? "?"} has invalid verification '${edition.verification}'`);
    }
    if (!DATE_RE.test(edition.retrieved ?? "")) {
      problems.push(`editions: pin ${edition.id ?? "?"} has invalid retrieval date`);
    }
  }
  for (const profile of ["nist", "cnsa2"] as const) {
    for (const row of data.status[profile]) {
      const where = `status[${profile}] ${row.algorithm ?? "?"}`;
      if (typeof row.algorithm !== "string" || row.algorithm.trim() === "") {
        problems.push(`${where}: missing algorithm`);
      }
      if (typeof row.status !== "string" || row.status.trim() === "") {
        problems.push(`${where}: missing status`);
      }
      problems.push(...citationProblems(row.citation, where));
    }
  }
  for (const rule of data.strengthRules) {
    const where = `strength-rules ${rule.id ?? "?"}`;
    if (typeof rule.id !== "string" || rule.id.trim() === "") {
      problems.push("strength-rules: rule without id");
    }
    if (rule.severity !== "red" && rule.severity !== "yellow") {
      problems.push(`${where}: invalid severity '${rule.severity}'`);
    }
    if (!Array.isArray(rule.profiles) || rule.profiles.length === 0) {
      problems.push(`${where}: no profiles`);
    }
    problems.push(...citationProblems(rule.citation, where));
  }
  return problems;
}

/**
 * Load standards data from an explicit directory and validate it fully.
 * Throws on any problem. Used by the release gate and by tests that plant
 * synthetic data.
 */
export function loadStandardsFrom(dir: string): StandardsData {
  const editionsFile = readJson<RawEditionsFile>(dir, "editions.json");
  const nistFile = readJson<RawStatusFile>(dir, "status-nist.json");
  const cnsa2File = readJson<RawStatusFile>(dir, "status-cnsa2.json");
  const strengthFile = readJson<RawStrengthFile>(dir, "strength-rules.json");
  const scoring = readJson<ScoringData>(dir, "scoring.json");

  const data: StandardsData = {
    version: editionsFile.version,
    editions: editionsFile.editions,
    status: {
      nist: nistFile.rows,
      cnsa2: cnsa2File.rows,
    },
    strengthRules: strengthFile.rules,
    scoring,
  };

  const problems = standardsProblems(data);
  if (problems.length > 0) {
    throw new Error(
      `Standards data failed validation:\n- ${problems.join("\n- ")}`,
    );
  }
  return data;
}

/** Load and fully validate the bundled standards data. Throws on any problem. */
export function loadStandards(): StandardsData {
  return loadStandardsFrom(dataPath("standards"));
}

/** Strength rules that raise findings under the given profile. */
export function strengthRulesForProfile(data: StandardsData, profile: Profile): StrengthRule[] {
  return data.strengthRules.filter((rule) => rule.profiles.includes(profile));
}

/** Status row for an algorithm under a profile, or undefined. */
export function statusRowFor(
  data: StandardsData,
  profile: Profile,
  algorithm: string,
): StatusRow | undefined {
  return data.status[profile].find((row) => row.algorithm === algorithm);
}

/**
 * Edition pins that block release: any pin marked unverified.
 * The release gate (task 2.5) fails while this list is non-empty.
 */
export function unverifiedEditions(data: StandardsData): EditionPin[] {
  return data.editions.filter((pin) => pin.verification === "unverified");
}