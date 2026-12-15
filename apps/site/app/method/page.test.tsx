// SPDX-License-Identifier: Apache-2.0
// Holds the method route's content contract (change pqcgrade-web-site,
// task 2.6): both profiles, all three indicators, and the
// measured-versus-estimated distinction are stated on the page.

import { render } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import Method from "./page";

describe("method route", () => {
  test("states both profiles", () => {
    const { container } = render(<Method />);
    const text = container.textContent ?? "";
    expect(text).toContain("nist");
    expect(text).toContain("cnsa2");
  });

  test("states all three indicators", () => {
    const { container } = render(<Method />);
    const text = container.textContent ?? "";
    expect(text).toContain("SEC-11");
    expect(text).toContain("SEC-12");
    expect(text).toContain("SEC-13");
  });

  test("states the standards each profile cites", () => {
    const { container } = render(<Method />);
    const text = container.textContent ?? "";
    expect(text).toContain("NIST IR 8547");
    expect(text).toContain("FIPS 203/204/205");
    expect(text).toContain("SP 800-208");
    expect(text).toContain("ML-KEM-1024");
  });

  test("states the measured-versus-estimated distinction", () => {
    const { container } = render(<Method />);
    const text = container.textContent ?? "";
    expect(text).toContain("Measured results come from parsed structures");
    expect(text).toContain("estimated results");
  });

  test("states the full verdict vocabulary", () => {
    const { container } = render(<Method />);
    const text = container.textContent ?? "";
    for (const verdict of [
      "quantum-safe",
      "in-transition",
      "migration-owed",
      "not-started",
      "no-crypto-in-source",
      "insufficient-data",
    ]) {
      expect(text).toContain(verdict);
    }
  });
});
