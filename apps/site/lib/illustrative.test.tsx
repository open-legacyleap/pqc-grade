// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom
// Holds the illustrative-labeling rule (change pqcgrade-web-site, task 3.5;
// sample-gallery-illustrative-notice): a view presenting exactly one sample
// carries the full stamp with that sample (detail page, home showcase), and a
// view presenting more than one states the statement once in a notice and
// marks every sample before its score. Removing a label from any view fails
// the matching assertion here.

import { render } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import Home from "../app/page";
import Samples from "../app/samples/page";
import SampleDetail from "../app/samples/[slug]/page";
import { getSamples } from "./samples";

const STAMP = '[data-testid="illustrative-stamp"]';
const NOTICE = '[data-testid="illustrative-notice"]';
const MARKER = '[data-testid="illustrative-marker"]';

describe("illustrative labeling on every sample view", () => {
  test("the home showcase carries one stamp per presented sample", () => {
    const { container } = render(<Home />);
    const showcase = container.querySelector(".explore-scan");
    expect(showcase, "the home page carries the sealed sample showcase").toBeTruthy();
    const panels = showcase?.querySelectorAll('[data-testid^="showcase-panel-"]');
    expect(panels?.length ?? 0).toBeGreaterThan(0);
    for (const panel of Array.from(panels ?? [])) {
      expect(panel.querySelectorAll(STAMP).length).toBe(1);
    }
  });

  test("the gallery states the statement once and marks every row", () => {
    const { container } = render(<Samples />);
    expect(container.querySelectorAll(NOTICE).length).toBe(1);
    const rows = container.querySelectorAll("li.sample-row");
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.querySelector(MARKER), "every gallery row is marked").toBeTruthy();
      expect(
        row.querySelector(STAMP),
        "the full stamp is not repeated per row",
      ).toBeNull();
    }
  });

  test("every detail page carries the stamp", async () => {
    for (const sample of getSamples()) {
      const element = await SampleDetail({
        params: Promise.resolve({ slug: sample.slug }),
      });
      const { container } = render(element);
      expect(
        container.querySelector(STAMP),
        `detail page for "${sample.slug}" carries the stamp`,
      ).toBeTruthy();
    }
  });

  test("the shared notice states what the samples are and are not", () => {
    const { container } = render(<Samples />);
    const notice = container.querySelector(NOTICE);
    const text = notice?.textContent ?? "";
    expect(text).toContain("Illustrative sample");
    expect(text).toContain("not a verdict on the project");
    expect(text).toContain("not a customer scan");
  });
});
