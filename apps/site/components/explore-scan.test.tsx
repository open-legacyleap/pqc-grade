// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom
// Holds the root-route interactive sealed showcase contract (change
// marketing-wow-site): sample switching, sealed-status filtering, finding
// details with citations, exactly one illustrative stamp per presented
// sample, and no scan surface or recomputation.

import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";

import type { ShowcaseSample } from "@/lib/showcase";

import { ExploreScan } from "./explore-scan";

const STAMP = '[data-testid="illustrative-stamp"]';

function sample(overrides: Partial<ShowcaseSample> = {}): ShowcaseSample {
  return {
    slug: "sample-a",
    label: "acme/alpha",
    scanTime: "2026-12-15T12:00:00.000Z",
    profile: "nist",
    tool: { name: "pqcgrade", version: "0.1.0" },
    verdict: {
      verdict: "in-transition",
      ranked: true,
      confidence: "medium",
      basis: "estimated",
      reason: "PQC use exists and classical asymmetric use is still counted.",
    },
    grades: {
      exposure: 1,
      strength: { red: 1, yellow: 1, grade: 2 },
      agility: 1,
    },
    coverage: {
      filesScanned: 12,
      filesTotal: 14,
      detectedLanguages: [{ language: "js", fileCount: 12 }],
    },
    counts: { findings: 4, inventory: 2, libraries: 1 },
    findings: [
      {
        id: "f-red",
        rule: "weak-hash",
        algorithm: "MD5",
        file: "src/a.js",
        line: 10,
        pathClass: "core",
        basis: "estimated",
        severity: "red",
        weakness: "weak hash",
        citation: {
          document: "NIST IR 8547",
          section: "Table 8",
          edition: "October 2026",
          url: "https://doi.org/10.6028/NIST.IR.8547",
        },
      },
      {
        id: "f-yellow",
        rule: "cnsa-weak",
        algorithm: "SHA-256",
        file: "src/b.js",
        line: 20,
        pathClass: "core",
        basis: "estimated",
        severity: "yellow",
      },
      {
        id: "f-info",
        rule: "inv-hmac",
        algorithm: "HMAC",
        file: "src/c.js",
        line: 30,
        basis: "estimated",
        severity: "info",
      },
      {
        id: "f-other",
        rule: "pqc-use",
        algorithm: "ML-KEM-768",
        file: "src/d.js",
        line: 40,
        basis: "measured",
      },
    ],
    inventory: [
      {
        algorithm: "MD5",
        family: "hash",
        quantumVulnerable: false,
        countsByUse: { unclassified: 1 },
        countsByPathClass: { core: 1 },
        status: "Deprecated",
      },
      {
        algorithm: "RSA",
        family: "classical-asymmetric",
        quantumVulnerable: true,
        countsByUse: { signature: 2 },
        countsByPathClass: { core: 2 },
      },
    ],
    ...overrides,
  };
}

describe("ExploreScan sealed sample showcase", () => {
  afterEach(cleanup);

  test("switches between presented samples", () => {
    const samples = [
      sample(),
      sample({
        slug: "sample-b",
        label: "acme/beta",
        verdict: { verdict: "quantum-safe", ranked: true, confidence: "medium", basis: "measured" },
        grades: { exposure: 3, strength: { red: 0, yellow: 0, grade: null }, agility: 3 },
      }),
    ];
    const { container } = render(<ExploreScan samples={samples} />);
    const first = container.querySelector('[data-testid="showcase-panel-sample-a"]') as HTMLElement;
    const second = container.querySelector('[data-testid="showcase-panel-sample-b"]') as HTMLElement;
    expect(first.hidden).toBe(false);
    expect(second.hidden).toBe(true);

    fireEvent.click(container.querySelector("#showcase-tab-sample-b")!);
    expect(first.hidden).toBe(true);
    expect(second.hidden).toBe(false);
    expect(second.textContent).toContain("quantum-safe");
    expect(second.textContent).toContain("grade not raised");
  });

  test("filters findings by sealed status and shows finding details with citations", () => {
    const { container } = render(<ExploreScan samples={[sample()]} />);
    const panel = container.querySelector('[data-testid="showcase-panel-sample-a"]') as HTMLElement;
    expect(panel.textContent).toContain("in-transition");
    expect(panel.textContent).toContain("1/3");
    expect(panel.textContent).toContain("red 1 · yellow 1");
    expect(panel.textContent).toContain("12/14 files scanned");

    const filters = within(panel).getByRole("group", {
      name: "Filter findings by sealed status",
    });
    fireEvent.click(within(filters).getByRole("button", { name: "Red" }));
    const findingButtons = () =>
      Array.from(panel.querySelectorAll("ul.list-none li button")).map(
        (button) => button.textContent ?? "",
      );
    expect(findingButtons().length).toBe(1);
    expect(findingButtons()[0]).toContain("MD5");
    expect(findingButtons()[0]).toContain("weak-hash");

    const detail = panel.querySelector('[data-testid="showcase-finding-detail"]') as HTMLElement;
    expect(detail.textContent).toContain("weak-hash");
    expect(detail.textContent).toContain("MD5");
    expect(detail.textContent).toContain("src/a.js:10");
    expect(detail.textContent).toContain("estimated");
    expect(detail.textContent).toContain("NIST IR 8547");
    expect(detail.textContent).toContain("Table 8");
    expect(detail.textContent).toContain("October 2026");

    fireEvent.click(within(filters).getByRole("button", { name: "All" }));
    const allButtons = Array.from(panel.querySelectorAll("ul.list-none li button"));
    const other = allButtons.find((button) =>
      (button.textContent ?? "").includes("ML-KEM-768"),
    )!;
    fireEvent.click(other);
    expect(detail.textContent).toContain("ML-KEM-768");
    expect(detail.textContent).toContain("src/d.js:40");
    expect(detail.textContent).toContain("measured");
  });

  test("renders one illustrative stamp per presented sample and neutral headings", () => {
    const samples = [sample(), sample({ slug: "sample-b", label: "acme/beta" })];
    const { container } = render(<ExploreScan samples={samples} />);
    expect(container.querySelectorAll(STAMP).length).toBe(samples.length);
    for (const s of samples) {
      const panel = container.querySelector(`[data-testid="showcase-panel-${s.slug}"]`)!;
      expect(panel.querySelectorAll(STAMP).length).toBe(1);
    }
    for (const heading of Array.from(container.querySelectorAll("h1,h2,h3,h4"))) {
      expect(heading.textContent ?? "").not.toMatch(/illustrative/i);
    }
    expect(container.textContent).toContain("View the full sample report");
  });

  test("has no scan surface and never offers an input", () => {
    const { container } = render(<ExploreScan samples={[sample()]} />);
    expect(container.querySelectorAll("input, textarea, select").length).toBe(0);
    expect(container.querySelectorAll("[contenteditable]").length).toBe(0);
    for (const button of Array.from(container.querySelectorAll("button"))) {
      expect(button.getAttribute("type")).toBe("button");
    }
  });
});
