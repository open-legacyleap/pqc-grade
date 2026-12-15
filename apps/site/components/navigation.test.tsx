// SPDX-License-Identifier: Apache-2.0
// Holds the shared navigation contract (change
// expand-site-reference-and-samples): primary routes in header and footer
// and the external $0 Assessment link on every route.

import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";

import { ASSESSMENT_URL, PRIMARY_NAV } from "@/lib/site-nav";

import { HeroHeaderSync } from "./hero-header-sync";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

describe("shared navigation", () => {
  afterEach(cleanup);
  const normalize = (href: string | null) => (href ?? "").replace(/\/+$/, "");

  test("header links to every primary route", () => {
    const { container } = render(<SiteHeader />);
    const hrefs = Array.from(container.querySelectorAll("a")).map((a) =>
      normalize(a.getAttribute("href")),
    );
    for (const item of PRIMARY_NAV) {
      const index = hrefs.indexOf(normalize(item.href));
      expect(index, `header links to ${item.href}`).toBeGreaterThanOrEqual(0);
      expect(container.querySelectorAll("a")[index]?.textContent).toBe(item.label);
    }
  });

  test("footer links to every primary route", () => {
    const { container } = render(<SiteFooter />);
    const hrefs = Array.from(container.querySelectorAll("a")).map((a) =>
      normalize(a.getAttribute("href")),
    );
    for (const item of PRIMARY_NAV) {
      expect(hrefs, `footer links to ${item.href}`).toContain(normalize(item.href));
    }
  });

  test("header defaults to the solid bar and stays legible without JS", () => {
    const { container } = render(<SiteHeader />);
    const header = container.querySelector("header");
    expect(header?.className).toContain("bg-white/95");
    expect(header?.getAttribute("data-over-hero")).toBeNull();
  });

  test("over-hero header variant keeps a solid default and gains dark-surface state", () => {
    const { container } = render(<SiteHeader overHero />);
    const header = container.querySelector("header");
    expect(header?.getAttribute("data-over-hero")).toBe("true");
    // Solid default until HeroHeaderSync marks it active (no JS => solid).
    expect(header?.className).toContain("bg-white/95");
    expect(header?.classList.contains("bg-transparent")).toBe(false);
    expect(header?.className).toContain("data-[hero-active=true]:bg-transparent");
    const assessment = container.querySelector(
      `a[href="${ASSESSMENT_URL}"]`,
    ) as HTMLAnchorElement;
    expect(assessment.className).toContain("group-data-[hero-active=true]:text-accent-200");
  });

  test("over-hero header links stay keyboard focusable", () => {
    const { container } = render(<SiteHeader overHero />);
    const links = Array.from(container.querySelectorAll("a"));
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      if (typeof (link as HTMLElement).focus !== "function") continue;
      (link as HTMLElement).focus();
      expect(document.activeElement).toBe(link);
    }
  });

  test("HeroHeaderSync toggles the over-hero state from hero visibility", async () => {
    let callback: IntersectionObserverCallback | undefined;
    const original = globalThis.IntersectionObserver;
    class FakeObserver {
      constructor(cb: IntersectionObserverCallback) {
        callback = cb;
      }
      observe() {}
      disconnect() {}
      unobserve() {}
      takeRecords() {
        return [];
      }
      root = null;
      rootMargin = "";
      thresholds = [];
    }
    globalThis.IntersectionObserver =
      FakeObserver as unknown as typeof IntersectionObserver;
    try {
      const { container } = render(
        <div>
          <SiteHeader overHero />
          <div data-hero>
            <HeroHeaderSync />
          </div>
        </div>,
      );
      await act(async () => {});
      const header = container.querySelector("header");
      expect(header?.getAttribute("data-hero-active")).toBe("false");
      expect(callback).toBeDefined();
      await act(async () => {
        callback?.(
          [{ isIntersecting: true } as IntersectionObserverEntry],
          {} as IntersectionObserver,
        );
      });
      expect(header?.getAttribute("data-hero-active")).toBe("true");
      await act(async () => {
        callback?.(
          [{ isIntersecting: false } as IntersectionObserverEntry],
          {} as IntersectionObserver,
        );
      });
      expect(header?.getAttribute("data-hero-active")).toBe("false");
    } finally {
      globalThis.IntersectionObserver = original;
    }
  });

  test("header carries the external $0 Assessment link", () => {
    const { container } = render(<SiteHeader />);
    const link = container.querySelector(`a[href="${ASSESSMENT_URL}"]`);
    expect(link).toBeTruthy();
    expect(link?.textContent).toBe("$0 Assessment");
    expect(link?.getAttribute("target")).toBe("_blank");
    expect(link?.getAttribute("rel")).toContain("noopener");
    expect(ASSESSMENT_URL).toBe(
      "https://www.legacyleap.ai/legacy-codebase-assessment",
    );
  });
});
