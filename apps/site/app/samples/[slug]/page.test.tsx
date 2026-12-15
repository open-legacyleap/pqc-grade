// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom
// Holds the sample detail contract (change pqcgrade-web-site, task 3.4):
// displayed values equal the sealed envelope values (nothing re-derived),
// the page carries the illustrative stamp and provenance, and unknown
// slugs serve the not-found document.

import { render } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { getSample, getSamples } from "@/lib/samples";

import SampleDetail, { dynamicParams, generateStaticParams } from "./page";

async function renderSample(slug: string) {
  const element = await SampleDetail({
    params: Promise.resolve({ slug }),
  });
  return render(element);
}

describe("sample detail", () => {
  test("generateStaticParams covers exactly the committed slugs", () => {
    const params = generateStaticParams();
    const slugs = params.map((p) => p.slug).sort();
    const committed = getSamples().map((s) => s.slug).sort();
    expect(slugs).toEqual(committed);
  });

  test("dynamicParams is false: unknown slugs are not generated at request time", () => {
    expect(dynamicParams).toBe(false);
  });

  test("the rendered verdict equals the sealed verdict", async () => {
    const sample = getSample("bundled-fixtures");
    expect(sample).toBeDefined();
    const { container } = await renderSample("bundled-fixtures");
    const verdict = container.querySelector('[data-testid="sealed-verdict"]');
    expect(verdict?.textContent).toContain(sample!.envelope.verdict.verdict);
    expect(verdict?.textContent).toContain(sample!.envelope.profile);
  });

  test("the rendered grades equal the sealed grades", async () => {
    const sample = getSample("bundled-fixtures")!;
    const { container } = await renderSample("bundled-fixtures");
    const sec11 = container.querySelector('[data-testid="sealed-sec11"]');
    const sec12 = container.querySelector('[data-testid="sealed-sec12"]');
    const sec13 = container.querySelector('[data-testid="sealed-sec13"]');
    const { sec11Exposure, sec12Strength, sec13Agility } = sample.envelope.grades;
    expect(sec11?.textContent).toBe(
      sec11Exposure === null ? "not graded" : `${sec11Exposure}/3`,
    );
    expect(sec12?.textContent).toContain(`red ${sec12Strength.red}`);
    expect(sec12?.textContent).toContain(`yellow ${sec12Strength.yellow}`);
    expect(sec13?.textContent).toBe(
      sec13Agility === null ? "not graded" : `${sec13Agility}/3`,
    );
  });

  test("the rendered coverage equals the sealed coverage", async () => {
    const sample = getSample("bundled-fixtures")!;
    const { container } = await renderSample("bundled-fixtures");
    const coverage = container.querySelector('[data-testid="sealed-coverage"]');
    expect(coverage?.textContent).toContain(
      `${sample.envelope.coverage.filesScanned}/${sample.envelope.coverage.filesTotal} files scanned`,
    );
    const text = container.textContent ?? "";
    for (const surface of sample.envelope.coverage.notExamined) {
      expect(text).toContain(surface);
    }
  });

  test("the rendered findings count equals the sealed findings count", async () => {
    const sample = getSample("bundled-fixtures")!;
    const { container } = await renderSample("bundled-fixtures");
    const text = container.textContent ?? "";
    expect(text).toContain(`Findings (${sample.envelope.findings.length})`);
    for (const finding of sample.envelope.findings) {
      expect(text).toContain(finding.rule);
      expect(text).toContain(`${finding.file}:${finding.line}`);
    }
  });

  test("the rendered provenance equals the sealed provenance", async () => {
    const sample = getSample("bundled-fixtures")!;
    const { container } = await renderSample("bundled-fixtures");
    const provenance = container.querySelector('[data-testid="sealed-provenance"]');
    expect(provenance?.textContent).toContain(sample.envelope.tool.name);
    expect(provenance?.textContent).toContain(sample.envelope.tool.version);
    expect(provenance?.textContent).toContain(sample.envelope.scanTime);
    // Stable display label from the committed sidecar, never an absolute path.
    expect(provenance?.textContent).toContain(sample.meta?.displayLabel ?? "");
    expect(container.textContent ?? "").not.toMatch(/\/Users\/[^\s"<]*/);
  });

  test("renders the full sealed envelope sections", async () => {
    const sample = getSample("bundled-fixtures")!;
    const { container } = await renderSample("bundled-fixtures");
    const env = sample.envelope;

    const libraries = container.querySelector('[data-testid="sealed-libraries"]');
    expect(libraries?.textContent).toContain(env.libraries[0].name);
    expect(libraries?.textContent).toContain(env.libraries[0].pqcPath);

    const suppressed = container.querySelector('[data-testid="sealed-suppressed"]');
    expect(suppressed?.textContent).toContain(String(env.suppressed.total));
    for (const match of env.suppressed.matches) {
      expect(suppressed?.textContent).toContain(match.rule);
      expect(suppressed?.textContent).toContain(match.reason);
    }

    const hybrid = container.querySelector('[data-testid="sealed-hybrid"]');
    for (const credit of env.hybridCredits) {
      expect(hybrid?.textContent).toContain(credit.hybrid);
      expect(hybrid?.textContent).toContain(credit.classicalComponent);
    }

    const standards = container.querySelector('[data-testid="sealed-standards"]');
    expect(standards?.textContent).toContain(env.standards.version);
    expect(standards?.textContent).toContain(env.standards.snapshot.version);
    expect(standards?.textContent).toContain(env.standards.snapshot.date);

    const text = container.textContent ?? "";
    expect(text).toContain(`Libraries (${env.libraries.length})`);
    expect(text).toContain(`Suppressed matches (${env.suppressed.total})`);
    expect(text).toContain(`Hybrid credits (${env.hybridCredits.length})`);
    expect(text).toContain(`Unread candidates`);
  });

  test("findings and citations link to reference entries only when anchors exist", async () => {
    const { container } = await renderSample("bundled-fixtures");
    const links = Array.from(container.querySelectorAll('a[href*="#rule-"]'));
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      const href = link.getAttribute("href") ?? "";
      expect(href).toMatch(/\/rules\/?#rule-[a-z0-9-]+$/);
    }
    const standardsLinks = Array.from(
      container.querySelectorAll('a[href*="#edition-"]'),
    );
    expect(standardsLinks.length).toBeGreaterThan(0);
    for (const link of standardsLinks) {
      expect(link.getAttribute("href") ?? "").toMatch(/\/standards\/?#edition-/);
    }
  });

  test("repo-backed samples show repository and commit provenance links", async () => {
    const sample = getSamples().find((s) => s.meta?.repository && s.meta?.commit);
    expect(sample).toBeDefined();
    const { container } = await renderSample(sample!.slug);
    const provenance = container.querySelector('[data-testid="sample-provenance"]');
    expect(provenance?.textContent).toContain(sample!.meta!.repository!);
    expect(provenance?.textContent).toContain(sample!.meta!.commit!);
    if (sample!.meta!.url) {
      const link = provenance?.querySelector(`a[href="${sample!.meta!.url}"]`);
      expect(link).toBeTruthy();
    }
    // The absolute sealed target is not rendered anywhere.
    expect(container.textContent ?? "").not.toContain(sample!.envelope.target);
  });

  test("the detail page carries the illustrative stamp", async () => {
    const { container } = await renderSample("bundled-fixtures");
    expect(
      container.querySelector('[data-testid="illustrative-stamp"]'),
    ).toBeTruthy();
  });

  test("an unknown slug serves the not-found document", async () => {
    await expect(
      SampleDetail({ params: Promise.resolve({ slug: "does-not-exist" }) }),
    ).rejects.toThrow();
  });
});
