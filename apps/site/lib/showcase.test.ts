// SPDX-License-Identifier: Apache-2.0
// @vitest-environment node
// Holds the sealed-only showcase projection (change marketing-wow-site,
// design D4): bounded most-recent samples, verbatim sealed values, and no
// recomputation or derivation.

import { describe, expect, test } from "vitest";

import type { SealedSample } from "./envelope";
import { getSamples, targetDisplayLabel, type Sample } from "./samples";
import {
  SHOWCASE_FINDINGS_PER_BUCKET,
  SHOWCASE_INVENTORY_LIMIT,
  SHOWCASE_SAMPLE_LIMIT,
  getShowcaseSamples,
  projectShowcaseSample,
} from "./showcase";

describe("showcase sealed projection", () => {
  test("projects up to four most-recent committed samples in sealed order", () => {
    const samples = getSamples();
    const projected = getShowcaseSamples();
    expect(projected.length).toBeLessThanOrEqual(SHOWCASE_SAMPLE_LIMIT);
    expect(projected.length).toBe(Math.min(SHOWCASE_SAMPLE_LIMIT, samples.length));
    expect(projected.length).toBeGreaterThan(0);
    for (let i = 0; i < projected.length; i++) {
      expect(projected[i].slug).toBe(samples[i].slug);
      expect(projected[i].label).toBe(targetDisplayLabel(samples[i]));
    }
  });

  test("every projected value matches the committed envelope verbatim", () => {
    for (const sample of getSamples()) {
      const projected = projectShowcaseSample(sample);
      const env = sample.envelope;
      expect(projected.scanTime).toBe(env.scanTime);
      expect(projected.profile).toBe(env.profile);
      expect(projected.tool).toEqual(env.tool);
      expect(projected.verdict.verdict).toBe(env.verdict.verdict);
      expect(projected.verdict.ranked).toBe(env.verdict.ranked);
      expect(projected.verdict.confidence).toBe(env.verdict.confidence);
      expect(projected.verdict.basis).toBe(env.verdict.basis);
      expect(projected.grades.exposure).toBe(env.grades.exposure);
      expect(projected.grades.strength).toEqual(env.grades.strength);
      expect(projected.grades.agility).toBe(env.grades.agility);
      expect(projected.coverage.filesScanned).toBe(env.coverage.filesScanned);
      expect(projected.coverage.filesTotal).toBe(env.coverage.filesTotal);
      expect(projected.coverage.detectedLanguages).toEqual(
        env.coverage.detectedLanguages,
      );
      expect(projected.counts.findings).toBe(env.findings.length);
      expect(projected.counts.inventory).toBe(env.inventory.length);
      expect(projected.counts.libraries).toBe(env.libraries.length);

      const byId = new Map(env.findings.map((finding) => [finding.id, finding]));
      for (const finding of projected.findings) {
        const sealed = byId.get(finding.id);
        expect(sealed, `${sample.slug}: ${finding.id}`).toBeTruthy();
        expect(finding.rule).toBe(sealed!.rule);
        expect(finding.algorithm).toBe(sealed!.algorithm);
        expect(finding.file).toBe(sealed!.file);
        expect(finding.line).toBe(sealed!.line);
        expect(finding.basis).toBe(sealed!.basis);
        expect(finding.severity).toBe(sealed!.severity);
        expect(finding.citation?.document).toBe(sealed!.citation?.document);
        expect(finding.citation?.section).toBe(sealed!.citation?.section);
      }

      const sealedInventory = env.inventory.slice(0, SHOWCASE_INVENTORY_LIMIT);
      expect(projected.inventory.length).toBeLessThanOrEqual(
        SHOWCASE_INVENTORY_LIMIT,
      );
      for (let i = 0; i < projected.inventory.length; i++) {
        expect(projected.inventory[i].algorithm).toBe(
          sealedInventory[i].algorithm,
        );
        expect(projected.inventory[i].quantumVulnerable).toBe(
          sealedInventory[i].quantumVulnerable,
        );
        expect(projected.inventory[i].countsByUse).toEqual(
          sealedInventory[i].countsByUse,
        );
      }
    }
  });

  test("bounds findings per sealed status bucket and inventory rows", () => {
    const projected = getShowcaseSamples();
    for (const sample of projected) {
      expect(sample.findings.length).toBeLessThanOrEqual(
        SHOWCASE_FINDINGS_PER_BUCKET * 4,
      );
      expect(sample.inventory.length).toBeLessThanOrEqual(
        SHOWCASE_INVENTORY_LIMIT,
      );
    }
  });

  test("projection only changes when the sealed input changes", () => {
    const base = getSamples()[0];
    const first = projectShowcaseSample(base);
    const second = projectShowcaseSample(base);
    expect(second).toEqual(first);

    // Inconsistent sealed values must be carried verbatim, never re-derived.
    const mutated = JSON.parse(JSON.stringify(base)) as Sample;
    mutated.envelope = {
      ...(mutated.envelope as SealedSample),
      verdict: {
        ...mutated.envelope.verdict,
        verdict: "quantum-safe",
      },
      grades: {
        exposure: 3,
        strength: { red: 9, yellow: 7, grade: 2 },
        agility: 2,
      },
    } as SealedSample;
    const changed = projectShowcaseSample(mutated);
    expect(changed.verdict.verdict).toBe("quantum-safe");
    expect(changed.grades).toEqual({
      exposure: 3,
      strength: { red: 9, yellow: 7, grade: 2 },
      agility: 2,
    });
    // The findings list and counts stay the sealed input's values.
    expect(changed.findings).toEqual(first.findings);
    expect(changed.counts).toEqual(first.counts);
    expect(changed).not.toEqual(first);
  });
});
