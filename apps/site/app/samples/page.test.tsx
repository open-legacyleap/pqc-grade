// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom
// Holds the sample gallery contract (change pqcgrade-web-site, task 3.3):
// every committed envelope appears as a row, and the illustrative label
// precedes any score or verdict on every row.

import { render } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { getSamples } from "@/lib/samples";

import Samples from "./page";

describe("sample gallery", () => {
  test("renders one row per committed sealed envelope", () => {
    const { container } = render(<Samples />);
    const rows = container.querySelectorAll("li.sample-row");
    const samples = getSamples();
    expect(rows.length).toBe(samples.length);
    expect(rows.length).toBeGreaterThan(0);
  });

  test("the illustrative label precedes the verdict on every row", () => {
    const { container } = render(<Samples />);
    const rows = container.querySelectorAll("li.sample-row");
    for (const row of rows) {
      const stamp = row.querySelector('[data-testid="illustrative-stamp"]');
      const verdict = row.querySelector('[data-testid="sample-verdict"]');
      expect(stamp, "every row carries the illustrative stamp").toBeTruthy();
      expect(verdict, "every row states the sealed verdict").toBeTruthy();
      // DOCUMENT_POSITION_FOLLOWING on the stamp means the verdict comes
      // after it in document order.
      const position = stamp!.compareDocumentPosition(verdict!);
      expect(
        position & Node.DOCUMENT_POSITION_FOLLOWING,
        "the illustrative label must precede the score on every row",
      ).toBeTruthy();
    }
  });

  test("each row links to its pre-rendered detail route", () => {
    const { container } = render(<Samples />);
    const samples = getSamples();
    const links = container.querySelectorAll("li.sample-row a");
    // The test environment has no Next runtime, so trailingSlash is not
    // applied to rendered hrefs; match either form.
    const hrefs = Array.from(links).map((link) =>
      (link.getAttribute("href") ?? "").replace(/\/+$/, ""),
    );
    for (const sample of samples) {
      expect(hrefs).toContain(`/samples/${sample.slug}`);
    }
  });

  test("rows state the sealed coverage counts", () => {
    const { container } = render(<Samples />);
    const samples = getSamples();
    const text = container.textContent ?? "";
    for (const sample of samples) {
      expect(text).toContain(
        `${sample.envelope.coverage.filesScanned}/${sample.envelope.coverage.filesTotal} files`,
      );
    }
  });

  test("rows show committed repository and commit provenance when present", () => {
    const { container } = render(<Samples />);
    const withMeta = getSamples().filter((s) => s.meta?.repository && s.meta?.commit);
    expect(withMeta.length).toBeGreaterThan(0);
    for (const sample of withMeta) {
      const row = container.querySelector("li.sample-row");
      const allText = container.textContent ?? "";
      expect(allText).toContain(sample.meta!.repository!);
      expect(allText).toContain(sample.meta!.commit!);
      expect(row).toBeTruthy();
      if (sample.meta!.url) {
        const link = container.querySelector(
          `a[href="${sample.meta!.url}"]`,
        );
        expect(link?.textContent).toContain(sample.meta!.repository!);
      }
    }
    const text = container.textContent ?? "";
    for (const sample of getSamples()) {
      expect(text).not.toContain(sample.envelope.target);
    }
  });

  test("rows show red/yellow tallies, detected languages, and no absolute path", () => {
    const { container } = render(<Samples />);
    const samples = getSamples();
    const text = container.textContent ?? "";
    for (const sample of samples) {
      const { red, yellow } = sample.envelope.grades.sec12Strength;
      expect(text).toContain(`red ${red}`);
      expect(text).toContain(`yellow ${yellow}`);
      for (const lang of sample.envelope.coverage.detectedLanguages) {
        expect(text).toContain(`${lang.language} (${lang.fileCount})`);
      }
    }
    expect(text).not.toMatch(/\/Users\/[^\s"<]*/);
  });
});
