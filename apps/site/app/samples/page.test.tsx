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
});
