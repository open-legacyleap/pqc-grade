// SPDX-License-Identifier: Apache-2.0
// The committed sample set (change pqcgrade-web-site, design D5).
//
// The manifest is generated (lib/generated/samples.ts — never hand-edit);
// this module validates the generated data with the structural guard,
// derives nothing, and re-derives nothing: the site renders the sealed
// envelope values verbatim (web-site spec: sealed results are never
// re-derived). Delivery-safe: no filesystem access.

import { SEALED_ENTRIES, type SealedEntry } from "./generated/samples";
import { isSealedEnvelope, type SealedSample } from "./envelope";

/**
 * The CLI contract version this site renders. An envelope sealed by a
 * different scanner version is rejected at load — the site and the CLI
 * cannot silently drift (contract-version check).
 */
export const SUPPORTED_TOOL_VERSION = "0.1.0";

export interface Sample {
  slug: string;
  fileName: string;
  envelope: SealedSample;
}

/** Validates one manifest entry: structural guard, contract version, tool name. */
export function validateEntry(entry: SealedEntry): Sample {
  if (!isSealedEnvelope(entry.envelope)) {
    throw new Error(
      `samples: envelope "${entry.fileName}" failed the structural guard — regenerate the manifest (npm run prebuild -w site)`,
    );
  }
  if (entry.envelope.tool.version !== SUPPORTED_TOOL_VERSION) {
    throw new Error(
      `samples: envelope "${entry.fileName}" was sealed by scanner ${entry.envelope.tool.version}, but this site renders ${SUPPORTED_TOOL_VERSION}`,
    );
  }
  if (entry.envelope.tool.name !== "pqcgrade") {
    throw new Error(`samples: envelope "${entry.fileName}" is not a pqcgrade result`);
  }
  return { slug: entry.slug, fileName: entry.fileName, envelope: entry.envelope };
}

/**
 * Orders samples by sealed scan time descending, then slug. Pure: the
 * site never re-derives a value, it only orders committed ones.
 */
export function sortSamples(samples: Sample[]): Sample[] {
  return [...samples].sort((a, b) => {
    const byTime = Date.parse(b.envelope.scanTime) - Date.parse(a.envelope.scanTime);
    return byTime !== 0 ? byTime : a.slug.localeCompare(b.slug);
  });
}

let cached: Sample[] | undefined;

/**
 * Every committed sealed sample, ordered by sealed scan time descending,
 * then slug. Throws on an invalid or unsupported envelope — a corrupt
 * sample fails the build, it never renders.
 */
export function getSamples(): Sample[] {
  if (cached !== undefined) return cached;
  const samples = SEALED_ENTRIES.map(validateEntry);
  cached = sortSamples(samples);
  return cached;
}

/** One sample by slug, or undefined. */
export function getSample(slug: string): Sample | undefined {
  return getSamples().find((sample) => sample.slug === slug);
}
