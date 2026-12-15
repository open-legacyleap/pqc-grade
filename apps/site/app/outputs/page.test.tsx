// SPDX-License-Identifier: Apache-2.0
// Holds the outputs route contract (change
// expand-site-reference-and-samples): documents each output format, the
// CBOM, the badge, and a CI snippet, with no scan input on the page.

import { render } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import Outputs from "./page";

describe("outputs route", () => {
  test("documents every output format and the CI snippet", () => {
    const { container } = render(<Outputs />);
    const text = container.textContent ?? "";
    expect(text).toContain("JSON report");
    expect(text).toContain("Markdown and HTML reports");
    expect(text).toContain("CycloneDX 1.6 CBOM");
    expect(text).toContain("Badge");
    expect(text).toContain("Local CI workflow");
    expect(text).toContain("upload-artifact");
  });

  test("accepts no scan target or input", () => {
    const { container } = render(<Outputs />);
    expect(container.querySelector("form")).toBeNull();
    expect(container.querySelector("input")).toBeNull();
    expect(container.querySelector("textarea")).toBeNull();
  });
});
