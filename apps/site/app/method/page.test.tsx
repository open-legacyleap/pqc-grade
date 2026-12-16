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
    expect(text).toContain("Quantum exposure");
    expect(text).toContain("Primitive strength");
    expect(text).toContain("Crypto agility");
    expect(text).not.toMatch(/SEC-1[123]/);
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

  test("states the grade tables and verdict derivation order", () => {
    const { container } = render(<Method />);
    const text = container.textContent ?? "";
    expect(text).toContain("none on core paths");
    expect(text).toContain("core-path use with no PQC adoption");
    expect(text).toContain("Verdict derivation");
    expect(text).toContain("quantum-safe is withheld unless all of");
    expect(text).toContain("coverage-gap");
    expect(text).toContain("Worked examples");
    expect(text).toContain("E10");
  });

  test("states scoring conventions with weights, cap, and threshold", () => {
    const { container } = render(<Method />);
    const text = container.textContent ?? "";
    expect(text).toContain("Exposure 1");
    expect(text).not.toMatch(/SEC-1[123]/);
    expect(text).toContain("Exposure-zero cap");
    expect(text).toContain("40");
    expect(text).toContain("60");
  });

  test("states every pinned edition's verification state and links to reference routes", () => {
    const { container } = render(<Method />);
    const text = container.textContent ?? "";
    expect(text).toContain("verified");
    expect(text).toContain("NSA CNSA 2.0 advisory");
    const hrefs = Array.from(container.querySelectorAll("a")).map((a) =>
      (a.getAttribute("href") ?? "").replace(/\/+$/, ""),
    );
    expect(hrefs).toContain("/rules");
    expect(hrefs).toContain("/standards");
  });
});
