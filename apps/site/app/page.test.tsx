// SPDX-License-Identifier: Apache-2.0
// Holds the marketing route's above-the-fold contract (change
// pqcgrade-web-site, task 2.5): the install command, the privacy/no-network
// guarantee, and the coverage statement all live in the hero — the first
// section — before any feature content.

import { render } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import Home from "./page";

describe("marketing route", () => {
  test("the hero is the first section of main", () => {
    const { container } = render(<Home />);
    const sections = container.querySelectorAll("main > section");
    expect(sections.length).toBeGreaterThan(0);
    expect((sections[0] as HTMLElement).className).toContain("hero");
  });

  test("the hero carries the install command as the primary call to action", () => {
    const { container } = render(<Home />);
    const hero = container.querySelector(".hero");
    expect(hero).toBeTruthy();
    expect(hero?.textContent).toContain("npx pqcgrade scan . --out-dir pqcgrade-out");
  });

  test("the hero carries the privacy and no-network guarantee", () => {
    const { container } = render(<Home />);
    const hero = container.querySelector(".hero");
    expect(hero?.textContent).toContain("no network requests");
    expect(hero?.textContent).toContain("never leaves the building");
  });

  test("the hero carries the coverage statement", () => {
    const { container } = render(<Home />);
    const hero = container.querySelector(".hero");
    expect(hero?.textContent).toContain("not examined");
    expect(hero?.textContent).toContain("quantum exposure");
    expect(hero?.textContent).toContain("primitive strength");
    expect(hero?.textContent).toContain("crypto agility");
    expect(hero?.textContent).not.toMatch(/SEC-1[123]/);
  });

  test("the hero links to the sample gallery with neutral copy", () => {
    const { container } = render(<Home />);
    const hero = container.querySelector(".hero");
    // The link is a raw anchor whose href carries the deployment base
    // path; match the gallery path suffix either way.
    const link = hero?.querySelector('a[href$="/samples/"]');
    expect(link).toBeTruthy();
    expect(link?.textContent).toContain("sample reports");
    expect(link?.textContent).not.toMatch(/illustrative/i);
  });

  test("the teaser uses neutral chrome while carrying the illustrative stamp", () => {
    const { container } = render(<Home />);
    const teaser = container.querySelector(".teaser");
    expect(teaser).toBeTruthy();
    expect(teaser?.querySelector("#teaser-heading")?.textContent).toBe("Sample report");
    for (const heading of Array.from(container.querySelectorAll("h1, h2, h3"))) {
      expect(heading.textContent ?? "").not.toMatch(/illustrative/i);
    }
    const stamp = teaser?.querySelector('[data-testid="illustrative-stamp"]');
    expect(stamp?.textContent).toContain("Illustrative sample");
    expect(stamp?.textContent).toContain("not a verdict on the project");
    expect(stamp?.textContent).toContain("not a customer scan");
  });

  test("shows the release coverage summary", () => {
    const { container } = render(<Home />);
    const coverage = container.querySelector('[data-testid="release-coverage"]');
    expect(coverage?.textContent).toContain("Coverage in this release");
    expect(coverage?.textContent).toContain("detector rules");
    expect(coverage?.textContent).toContain("gated languages");
  });

  test("links to the Rules and Standards routes", () => {
    const { container } = render(<Home />);
    const hrefs = Array.from(container.querySelectorAll("a")).map((a) =>
      (a.getAttribute("href") ?? "").replace(/\/+$/, ""),
    );
    expect(hrefs).toContain("/rules");
    expect(hrefs).toContain("/standards");
  });
});
