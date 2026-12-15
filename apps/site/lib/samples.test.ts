// SPDX-License-Identifier: Apache-2.0
// @vitest-environment node
// Holds the sealed-sample pipeline (change pqcgrade-web-site, task 3.2):
// ordering by sealed scan time descending, slug derivation, and rejection
// of invalid or unsupported-version envelopes.

import { describe, expect, test } from "vitest";

import { slugFromFileName, buildManifestSource } from "../scripts/samples-lib.mjs";
import { isSealedEnvelope, type SealedSample } from "./envelope";
import {
  SUPPORTED_TOOL_VERSION,
  getSample,
  getSamples,
  sortSamples,
  validateEntry,
  type Sample,
} from "./samples";

function envelope(overrides: Partial<SealedSample> = {}): SealedSample {
  return {
    tool: { name: "pqcgrade", version: SUPPORTED_TOOL_VERSION },
    scanTime: "2026-12-15T12:00:00.000Z",
    target: "test/fixtures/scan-target",
    profile: "nist",
    standards: {},
    coverage: {
      filesTotal: 10,
      filesScanned: 10,
      skipped: [],
      scopeLimited: false,
      unreadCandidates: 0,
      detectedLanguages: [{ language: "typescript", fileCount: 10 }],
      uncoveredLanguages: [],
      notExamined: ["runtime TLS negotiation"],
    },
    findings: [],
    suppressed: { total: 0, matches: [] },
    hybridCredits: [],
    inventory: [],
    libraries: [],
    agility: { callSiteFiles: 0, coreCallSiteFiles: 0, cbomPresent: false },
    grades: { sec11Exposure: 0, sec12Strength: { red: 0, yellow: 0, grade: null }, sec13Agility: 0 },
    verdict: { verdict: "quantum-safe", ranked: true, confidence: "medium", basis: "measured" },
    ...overrides,
  } as SealedSample;
}

describe("slug derivation", () => {
  test("derives the slug from the file name without extension", () => {
    expect(slugFromFileName("bundled-fixtures.json")).toBe("bundled-fixtures");
    expect(slugFromFileName("rosenpass__rosenpass.json")).toBe("rosenpass__rosenpass");
  });

  test("rejects names that are not .json envelopes", () => {
    expect(() => slugFromFileName("report.txt")).toThrow();
    expect(() => slugFromFileName(".json")).toThrow();
  });
});

describe("ordering", () => {
  const older: Sample = {
    slug: "older",
    fileName: "older.json",
    envelope: envelope({ scanTime: "2026-01-01T00:00:00.000Z" }),
  };
  const newer: Sample = {
    slug: "newer",
    fileName: "newer.json",
    envelope: envelope({ scanTime: "2026-12-01T00:00:00.000Z" }),
  };
  const sameTimeA: Sample = {
    slug: "bbb",
    fileName: "bbb.json",
    envelope: envelope({ scanTime: "2026-06-01T00:00:00.000Z" }),
  };
  const sameTimeB: Sample = {
    slug: "aaa",
    fileName: "aaa.json",
    envelope: envelope({ scanTime: "2026-06-01T00:00:00.000Z" }),
  };

  test("sorts by sealed scan time descending", () => {
    const sorted = sortSamples([older, newer]);
    expect(sorted.map((s) => s.slug)).toEqual(["newer", "older"]);
  });

  test("breaks ties by slug", () => {
    const sorted = sortSamples([sameTimeA, sameTimeB]);
    expect(sorted.map((s) => s.slug)).toEqual(["aaa", "bbb"]);
  });

  test("sortSamples does not mutate its input", () => {
    const input = [older, newer];
    sortSamples(input);
    expect(input.map((s) => s.slug)).toEqual(["older", "newer"]);
  });
});

describe("envelope rejection", () => {
  test("rejects an envelope that fails the structural guard", () => {
    const broken = { ...envelope(), verdict: undefined } as unknown as SealedSample;
    expect(() => validateEntry({ slug: "x", fileName: "x.json", envelope: broken })).toThrow(
      /structural guard/,
    );
  });

  test("rejects an envelope sealed by an unsupported scanner version", () => {
    const future = envelope({ tool: { name: "pqcgrade", version: "99.0.0" } });
    expect(() =>
      validateEntry({ slug: "x", fileName: "x.json", envelope: future }),
    ).toThrow(/99\.0\.0/);
  });

  test("rejects an envelope that is not a pqcgrade result", () => {
    const other = envelope({ tool: { name: "other-scanner", version: SUPPORTED_TOOL_VERSION } });
    expect(() =>
      validateEntry({ slug: "x", fileName: "x.json", envelope: other }),
    ).toThrow(/not a pqcgrade result/);
  });

  test("accepts a well-formed envelope", () => {
    const sample = validateEntry({
      slug: "x",
      fileName: "x.json",
      envelope: envelope(),
    });
    expect(sample.slug).toBe("x");
  });

  test("the structural guard rejects non-objects and missing provenance", () => {
    expect(isSealedEnvelope(null)).toBe(false);
    expect(isSealedEnvelope("report")).toBe(false);
    expect(isSealedEnvelope({ ...envelope(), scanTime: "not-a-date" })).toBe(false);
    expect(isSealedEnvelope({ ...envelope(), profile: "custom" })).toBe(false);
    expect(isSealedEnvelope(envelope())).toBe(true);
  });
});

describe("committed sample set", () => {
  test("the committed fixture-corpus envelope loads and validates", () => {
    const samples = getSamples();
    expect(samples.length).toBeGreaterThan(0);
    const fixture = getSample("bundled-fixtures");
    expect(fixture).toBeDefined();
    // Sealed values are rendered verbatim — the test pins they exist as
    // committed, not recomputed.
    expect(fixture?.envelope.tool.name).toBe("pqcgrade");
    expect(fixture?.envelope.profile).toBe("nist");
    expect(["quantum-safe", "in-transition", "migration-owed", "not-started", "no-crypto-in-source", "insufficient-data"]).toContain(
      fixture?.envelope.verdict.verdict,
    );
  });

  test("getSamples is ordered by sealed scan time descending", () => {
    const samples = getSamples();
    for (let i = 1; i < samples.length; i += 1) {
      const prev = Date.parse(samples[i - 1].envelope.scanTime);
      const current = Date.parse(samples[i].envelope.scanTime);
      expect(current).toBeLessThanOrEqual(prev);
    }
  });

  test("unknown slugs resolve to undefined", () => {
    expect(getSample("does-not-exist")).toBeUndefined();
  });
});

describe("manifest source generation", () => {
  test("emits a data-only module with the entry fields", () => {
    const source = buildManifestSource([
      { slug: "x", fileName: "x.json", envelope: envelope() },
    ]);
    expect(source).toContain("GENERATED FILE");
    expect(source).toContain('slug: "x"');
    expect(source).toContain('fileName: "x.json"');
    expect(source).toContain("SEALED_ENTRIES");
  });
});
