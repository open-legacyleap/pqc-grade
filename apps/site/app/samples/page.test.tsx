// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom
// Holds the sample gallery contract (change pqcgrade-web-site, task 3.3;
// sample-gallery-illustrative-notice, design D7): every committed envelope
// appears as a row and is marked illustrative before any score or verdict,
// while the view states the illustrative statement exactly once.

import { render } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { getSamples } from "@/lib/samples";

import Samples, { metadata } from "./page";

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
      const marker = row.querySelector('[data-testid="illustrative-marker"]');
      const verdict = row.querySelector('[data-testid="sample-verdict"]');
      expect(marker, "every row carries the illustrative marker").toBeTruthy();
      expect(verdict, "every row states the sealed verdict").toBeTruthy();
      // DOCUMENT_POSITION_FOLLOWING on the marker means the verdict comes
      // after it in document order.
      const position = marker!.compareDocumentPosition(verdict!);
      expect(
        position & Node.DOCUMENT_POSITION_FOLLOWING,
        "the illustrative label must precede the score on every row",
      ).toBeTruthy();
    }
  });

  test("the view states the illustrative statement exactly once", () => {
    const { container } = render(<Samples />);
    const notices = container.querySelectorAll('[data-testid="illustrative-notice"]');
    expect(notices.length).toBe(1);
    const notice = notices[0];
    const text = notice.textContent ?? "";
    expect(text).toContain("Illustrative sample");
    expect(text).toContain("not a verdict on the project");
    expect(text).toContain("not a customer scan");
    // The statement is a dedicated notice, not part of the page chrome.
    const intro = container.querySelector("main .sample-intro");
    expect(intro, "the gallery carries an intro block").toBeTruthy();
    expect(intro!.contains(notice)).toBe(false);
    // It precedes every presented score.
    const firstVerdict = container.querySelector('[data-testid="sample-verdict"]');
    expect(firstVerdict, "the gallery states a verdict").toBeTruthy();
    expect(
      notice.compareDocumentPosition(firstVerdict!) & Node.DOCUMENT_POSITION_FOLLOWING,
      "the notice must precede the scores it qualifies",
    ).toBeTruthy();
    // The full stamp is reserved for single-sample views.
    expect(container.querySelector('[data-testid="illustrative-stamp"]')).toBeNull();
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

  test("rows show the sealed scan date in their provenance line", () => {
    const { container } = render(<Samples />);
    const withProvenance = getSamples().filter(
      (s) => s.meta?.repository && s.meta?.commit,
    );
    expect(withProvenance.length).toBeGreaterThan(0);
    const dates = withProvenance.map((s) => s.envelope.scanTime.slice(0, 10));
    const times = Array.from(container.querySelectorAll("li.sample-row time"));
    expect(times.length).toBe(withProvenance.length);
    for (const time of times) {
      expect(time.getAttribute("datetime")).toMatch(/^\d{4}-\d{2}-\d{2}T/);
      expect(dates).toContain(time.textContent);
    }
    const text = container.textContent ?? "";
    for (const date of dates) {
      expect(text).toContain(`sealed ${date}`);
    }
  });

  test("page chrome stays neutral while every row is marked illustrative", () => {
    const { container } = render(<Samples />);
    expect(metadata.title).toBe("Sample reports — PQC Grade");
    expect(String(metadata.title)).not.toMatch(/illustrative/i);
    expect(String(metadata.description)).not.toMatch(/illustrative/i);
    expect(container.querySelector("h1")?.textContent).toBe("Sample reports");
    const intro = container.querySelector("main .sample-intro");
    expect(intro?.textContent ?? "").not.toMatch(/illustrative/i);
    const notice = container.querySelector('[data-testid="illustrative-notice"]');
    expect(notice?.textContent).toContain("Illustrative samples");
    expect(notice?.textContent).toContain("not a verdict on the project");
    expect(notice?.textContent).toContain("not a customer scan");
    for (const heading of Array.from(container.querySelectorAll("h1, h2, h3"))) {
      expect(heading.textContent ?? "").not.toMatch(/illustrative/i);
    }
    for (const row of Array.from(container.querySelectorAll("li.sample-row"))) {
      const marker = row.querySelector('[data-testid="illustrative-marker"]');
      expect(marker?.textContent).toContain("Illustrative sample");
    }
  });

  test("rows show red/yellow tallies, detected languages, and no absolute path", () => {
    const { container } = render(<Samples />);
    const samples = getSamples();
    const text = container.textContent ?? "";
    for (const sample of samples) {
      const { red, yellow } = sample.envelope.grades.strength;
      expect(text).toContain(`red ${red}`);
      expect(text).toContain(`yellow ${yellow}`);
      for (const lang of sample.envelope.coverage.detectedLanguages) {
        expect(text).toContain(`${lang.language} (${lang.fileCount})`);
      }
    }
    expect(text).not.toMatch(/\/Users\/[^\s"<]*/);
    expect(text).not.toMatch(/\/(?:Users|tmp|private\/var)\//);
  });
});
