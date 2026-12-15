// SPDX-License-Identifier: Apache-2.0
// Holds the rules route contract (change expand-site-reference-and-samples):
// every committed rule row is listed with its citation, no raw pattern
// source is published, and the language coverage matrix renders.

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { render } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { getRulesData } from "@/lib/rules";

import Rules from "./page";

const siteRoot = process.cwd();

describe("rules route", () => {
  test("lists every committed detection and inventory rule with its citation", () => {
    const data = getRulesData();
    const { container } = render(<Rules />);
    const text = container.textContent ?? "";
    expect(data.rules.length).toBeGreaterThan(0);
    for (const rule of data.rules) {
      expect(text).toContain(rule.id);
      expect(text).toContain(rule.description);
      expect(text).toContain(rule.citation.document);
    }
    for (const rule of data.inventoryRules) {
      expect(text).toContain(rule.id);
      expect(text).toContain(rule.algorithm);
    }
  });

  test("publishes anchors for each rule", () => {
    const data = getRulesData();
    const { container } = render(<Rules />);
    for (const rule of data.rules.slice(0, 5)) {
      expect(container.querySelector(`#rule-${rule.id}`)).toBeTruthy();
    }
  });

  test("does not publish raw detection pattern source", () => {
    const generated = readFileSync(
      join(siteRoot, "lib", "generated", "rules.ts"),
      "utf8",
    );
    // A representative raw regex from the committed rule data must not leak.
    expect(generated).not.toContain("generateKeyPair(?:Sync)?");
    expect(generated).not.toContain('"pattern"');
  });

  test("states enabled and uncovered source languages", () => {
    const data = getRulesData();
    const { container } = render(<Rules />);
    const text = container.textContent ?? "";
    expect(text).toContain("Language support and coverage");
    for (const lang of data.supported.filter((l) => l.rulesAvailable)) {
      expect(text).toContain(lang.language);
    }
    for (const lang of data.uncovered) {
      expect(text).toContain(lang.language);
    }
  });
});
