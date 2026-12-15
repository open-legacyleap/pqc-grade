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
    expect(hero?.textContent).toContain("SEC-11");
  });

  test("the report teaser links to the sample gallery labelled illustrative", () => {
    const { container } = render(<Home />);
    const hero = container.querySelector(".hero");
    // The link is a raw anchor whose href carries the deployment base
    // path; match the gallery path suffix either way.
    const link = hero?.querySelector('a[href$="/samples/"]');
    expect(link).toBeTruthy();
    expect(link?.textContent).toContain("illustrative");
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
