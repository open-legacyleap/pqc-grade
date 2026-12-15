// SPDX-License-Identifier: Apache-2.0
// Holds the marketing route's above-the-fold contract, showcase integration,
// and audience sections (change marketing-wow-site; original hero contract
// from change pqcgrade-web-site, task 2.5).

import { render } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { ASSESSMENT_URL } from "@/lib/site-nav";
import { getShowcaseSamples } from "@/lib/showcase";

import Home from "./page";

function normalize(href: string | null) {
  return (href ?? "").replace(/\/+$/, "");
}

describe("marketing route", () => {
  test("the hero is the first section of main and carries the dark brand surface", () => {
    const { container } = render(<Home />);
    const sections = container.querySelectorAll("main > section");
    expect(sections.length).toBeGreaterThan(0);
    const hero = sections[0] as HTMLElement;
    expect(hero.className).toContain("hero");
    expect(hero.className).toContain("hero-surface");
    expect(hero.getAttribute("data-hero")).toBe("true");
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

  test("the showcase uses neutral chrome while carrying one stamp per presented sample", () => {
    const { container } = render(<Home />);
    const section = container.querySelector(".explore-scan");
    expect(section).toBeTruthy();
    expect(container.querySelector("#showcase-heading")?.textContent).toBe(
      "Explore a real scan",
    );
    for (const heading of Array.from(container.querySelectorAll("h1, h2, h3, h4"))) {
      expect(heading.textContent ?? "").not.toMatch(/illustrative/i);
    }
    const panels = section?.querySelectorAll('[data-testid^="showcase-panel-"]');
    const presented = getShowcaseSamples().length;
    expect(panels?.length).toBe(presented);
    expect(section?.querySelectorAll('[data-testid="illustrative-stamp"]').length).toBe(
      presented,
    );
    for (const panel of Array.from(panels ?? [])) {
      const stamp = panel.querySelector('[data-testid="illustrative-stamp"]');
      expect(stamp?.textContent).toContain("Illustrative sample");
      expect(stamp?.textContent).toContain("not a verdict on the project");
      expect(stamp?.textContent).toContain("not a customer scan");
    }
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
      normalize(a.getAttribute("href")),
    );
    expect(hrefs).toContain("/rules");
    expect(hrefs).toContain("/standards");
  });

  test("shows the transition timeline from pinned standards with the assessment path", () => {
    const { container } = render(<Home />);
    const section = container.querySelector(".why-now");
    expect(section).toBeTruthy();
    const text = section?.textContent ?? "";
    expect(text).toContain("2030");
    expect(text).toContain("2035");
    expect(text).toContain("NIST IR 8547");
    const assessment = section?.querySelector(`a[href="${ASSESSMENT_URL}"]`);
    expect(assessment).toBeTruthy();
    expect(assessment?.textContent).toContain("$0 Assessment");
  });

  test("shows the credibility section with reference links", () => {
    const { container } = render(<Home />);
    const section = container.querySelector(".credibility");
    expect(section).toBeTruthy();
    const text = (section?.textContent ?? "").toLowerCase();
    expect(text).toContain("deterministic");
    expect(text).toContain("citation");
    expect(text).toContain("measured");
    expect(text).toContain("estimated");
    expect(text).toContain("zero runtime dependencies");
    expect(text).toContain("apache-2.0");
    expect(text).toContain("not examined");
    const hrefs = Array.from(section?.querySelectorAll("a") ?? []).map((a) =>
      normalize(a.getAttribute("href")),
    );
    expect(hrefs).toContain("/method");
    expect(hrefs).toContain("/rules");
    expect(hrefs).toContain("/standards");
    expect(hrefs).toContain("/outputs");
  });

  test("shows the outputs showcase from real committed artifacts", () => {
    const { container } = render(<Home />);
    const section = container.querySelector(".outputs");
    expect(section).toBeTruthy();
    expect(section?.querySelector('[data-testid="output-report"]')?.textContent).toContain(
      "report.json",
    );
    expect(section?.querySelector('[data-testid="output-cbom"]')?.textContent).toContain(
      "CycloneDX 1.6",
    );
    const badge = section?.querySelector('[data-testid="output-badge"]');
    expect(badge?.textContent).toContain("Badge");
    expect(badge?.querySelector("svg")).toBeTruthy();
    expect(badge?.querySelector("svg title")?.textContent).toContain("PQC Grade");
    expect(section?.textContent).toContain("npx pqcgrade scan . --out-dir pqcgrade-out");
    expect(section?.textContent).toContain("not a live scan");
    const assessment = section?.querySelector(`a[href="${ASSESSMENT_URL}"]`);
    expect(assessment).toBeTruthy();
  });

  test("sections appear in the proof-first order", () => {
    const { container } = render(<Home />);
    const sections = Array.from(container.querySelectorAll("main section")).map((el) =>
      Array.from(el.classList).find((name) =>
        ["hero", "why-now", "explore-scan", "credibility", "outputs"].includes(name),
      ),
    );
    expect(sections).toEqual([
      "hero",
      "why-now",
      "explore-scan",
      "credibility",
      "outputs",
    ]);
  });
});
