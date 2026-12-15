// SPDX-License-Identifier: Apache-2.0
// @vitest-environment node
// Holds the optional sample metadata sidecar contract (change
// expand-site-reference-and-samples, design D5/D6).

import { describe, expect, test } from "vitest";

import {
  buildManifestSource,
  isEnvelopeFileName,
  metaFileNameForSlug,
  validateSampleMeta,
} from "../scripts/samples-lib.mjs";
import { getSamples, targetDisplayLabel } from "./samples";

describe("sample metadata sidecars", () => {
  test("envelope listing ignores .meta.json sidecars", () => {
    expect(isEnvelopeFileName("bundled-fixtures.json")).toBe(true);
    expect(isEnvelopeFileName("bundled-fixtures.meta.json")).toBe(false);
    expect(metaFileNameForSlug("x")).toBe("x.meta.json");
  });

  test("accepts a valid sidecar", () => {
    expect(
      validateSampleMeta({
        displayLabel: "owner/repo",
        repository: "owner/repo",
        commit: "abc123",
        url: "https://github.com/owner/repo",
      }),
    ).toEqual({
      displayLabel: "owner/repo",
      repository: "owner/repo",
      commit: "abc123",
      url: "https://github.com/owner/repo",
    });
  });

  test("rejects invalid sidecars", () => {
    expect(() => validateSampleMeta(null)).toThrow();
    expect(() => validateSampleMeta({})).toThrow(/displayLabel/);
    expect(() => validateSampleMeta({ displayLabel: "x", url: "ftp://x" })).toThrow(/url/);
    expect(() => validateSampleMeta({ displayLabel: "x", extra: 1 })).toThrow(/unknown field/);
    expect(() => validateSampleMeta({ displayLabel: "x", commit: "" })).toThrow(/commit/);
  });

  test("manifest source includes sidecar metadata when present", () => {
    const source = buildManifestSource([
      {
        slug: "x",
        fileName: "x.json",
        envelope: { tool: { name: "pqcgrade", version: "0.1.0" } },
        meta: { displayLabel: "owner/repo", repository: "owner/repo", commit: "abc" },
      },
    ]);
    expect(source).toContain('"displayLabel": "owner/repo"');
    expect(source).toContain('"repository": "owner/repo"');
    expect(source).toContain('"commit": "abc"');
  });

  test("committed fixture sample carries its sidecar label", () => {
    const fixture = getSamples().find((s) => s.slug === "bundled-fixtures");
    expect(fixture?.meta?.displayLabel).toBe("bundled fixture corpus");
    expect(targetDisplayLabel(fixture!)).toBe("bundled fixture corpus");
  });

  test("target display label falls back to basename rather than an absolute path", () => {
    expect(
      targetDisplayLabel({
        envelope: { target: "/Users/someone/repo/apps/fixture/" } as never,
      }),
    ).toBe("fixture");
    expect(
      targetDisplayLabel({
        envelope: { target: "https://example.invalid/x" } as never,
        meta: { displayLabel: "owner/repo" },
      }),
    ).toBe("owner/repo");
  });
});
