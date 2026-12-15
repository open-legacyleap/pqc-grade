// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom
// Holds the illustrative-labeling rule (change pqcgrade-web-site, task
// 3.5): the shared stamp appears on every view that presents a sample —
// gallery row, detail page, and home teaser. Removing the stamp from any
// view fails the matching assertion here.

import { render } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import Home from "../app/page";
import Samples from "../app/samples/page";
import SampleDetail from "../app/samples/[slug]/page";
import { getSamples } from "./samples";

const STAMP = '[data-testid="illustrative-stamp"]';

describe("illustrative labeling on every sample view", () => {
  test("the home teaser carries the stamp", () => {
    const { container } = render(<Home />);
    const teaser = container.querySelector(".teaser");
    expect(teaser, "the home page carries a sample teaser").toBeTruthy();
    expect(teaser?.querySelector(STAMP), "the teaser carries the stamp").toBeTruthy();
  });

  test("every gallery row carries the stamp", () => {
    const { container } = render(<Samples />);
    const rows = container.querySelectorAll("li.sample-row");
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.querySelector(STAMP)).toBeTruthy();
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

  test("the stamp states what the sample is and is not", () => {
    const { container } = render(<Samples />);
    const stamp = container.querySelector(STAMP);
    const text = stamp?.textContent ?? "";
    expect(text).toContain("Illustrative sample");
    expect(text).toContain("not a verdict on the project");
    expect(text).toContain("not a customer scan");
  });
});
