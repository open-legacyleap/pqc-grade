// SPDX-License-Identifier: Apache-2.0
// Holds the shared navigation contract (change
// expand-site-reference-and-samples): primary routes in header and footer
// and the external $0 Assessment link on every route.

import { render } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { ASSESSMENT_URL, PRIMARY_NAV } from "@/lib/site-nav";

import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

describe("shared navigation", () => {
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
