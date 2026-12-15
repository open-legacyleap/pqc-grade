// SPDX-License-Identifier: Apache-2.0
// @vitest-environment node
// Holds the sample provenance sidecar contract (change
// expand-site-reference-and-samples, design D5/D6;
// expand-real-sample-gallery, design D2/D5).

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
    expect(isEnvelopeFileName("psf-requests.json")).toBe(true);
    expect(isEnvelopeFileName("psf-requests.meta.json")).toBe(false);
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
    expect(() => validateSampleMeta({ displayLabel: "x" })).toThrow(/repository/);
    expect(() =>
      validateSampleMeta({ displayLabel: "x", repository: "owner/repo" }),
    ).toThrow(/commit/);
    expect(() =>
      validateSampleMeta({
        displayLabel: "x",
        repository: "owner/repo",
        commit: "abc123",
      }),
    ).toThrow(/url/);
    expect(() =>
      validateSampleMeta({
        displayLabel: "x",
        repository: "owner/repo",
        commit: "abc123",
        url: "ftp://x",
      }),
    ).toThrow(/url/);
    expect(() => validateSampleMeta({ displayLabel: "x", extra: 1 })).toThrow(/unknown field/);
    expect(() =>
      validateSampleMeta({ displayLabel: "x", repository: "owner/repo", commit: "" }),
    ).toThrow(/commit/);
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

  test("every committed sample carries a valid sidecar with a stable display label", () => {
    const samples = getSamples();
    expect(samples.length).toBeGreaterThan(0);
    for (const sample of samples) {
      expect(sample.meta, sample.slug).toBeDefined();
      expect(() => validateSampleMeta(sample.meta!), sample.slug).not.toThrow();
      expect(sample.meta!.displayLabel.length, sample.slug).toBeGreaterThan(0);
      expect(sample.meta!.repository, sample.slug).toMatch(/^[^/\s]+\/[^/\s]+$/);
      expect(sample.meta!.commit, sample.slug).toMatch(/^[0-9a-f]{40}$/);
      expect(sample.meta!.url, sample.slug).toBe(
        `https://github.com/${sample.meta!.repository}`,
      );
      expect(targetDisplayLabel(sample), sample.slug).toBe(sample.meta!.displayLabel);
    }
    const auth0 = samples.find((s) => s.slug === "auth0-node-jsonwebtoken");
    expect(auth0?.meta?.displayLabel).toBe("auth0/node-jsonwebtoken");
    expect(auth0?.meta?.commit).toBe("b924272f29192e12926b5414546f7c5bfcc9579d");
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
