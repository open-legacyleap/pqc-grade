// @vitest-environment node
// SPDX-License-Identifier: Apache-2.0
// Holds the status semantics of the site (change pqcgrade-web-site, task
// 2.4): every verdict and severity maps to exactly one status token, the
// vocabulary stays in lockstep with the CLI schema, and no component
// hardcodes status colors.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

import {
  SEVERITIES,
  STATUS_CSS_VAR,
  VERDICTS,
  severityStatus,
  verdictStatus,
  type StatusToken,
} from "./status";

const siteRoot = fileURLToPath(new URL("..", import.meta.url));
const schemaPath = join(siteRoot, "..", "cli", "schemas", "result.schema.json");

const ALLOWED_TOKENS: StatusToken[] = [
  "error",
  "warning",
  "success",
  "info",
  "neutral",
];

describe("verdict and severity status mapping", () => {
  test("every verdict maps to exactly one allowed status token", () => {
    for (const verdict of VERDICTS) {
      const token = verdictStatus(verdict);
      expect(ALLOWED_TOKENS).toContain(token);
    }
  });

  test("every severity maps to exactly one allowed status token", () => {
    for (const severity of SEVERITIES) {
      const token = severityStatus(severity);
      expect(ALLOWED_TOKENS).toContain(token);
    }
  });

  test("the mapping is total and deterministic", () => {
    // Same input, same token, on repeated calls; no undefined escapes.
    for (const verdict of VERDICTS) {
      expect(verdictStatus(verdict)).toBe(verdictStatus(verdict));
    }
    for (const severity of SEVERITIES) {
      expect(severityStatus(severity)).toBe(severityStatus(severity));
    }
  });

  test("every status token has a CSS variable entry (neutral is undefined)", () => {
    for (const token of ALLOWED_TOKENS) {
      expect(token in STATUS_CSS_VAR).toBe(true);
    }
    expect(STATUS_CSS_VAR.neutral).toBeUndefined();
    for (const token of ALLOWED_TOKENS) {
      if (token !== "neutral") {
        expect(STATUS_CSS_VAR[token]).toMatch(/^var\(--cds-support-/);
      }
    }
  });
});

describe("vocabulary stays in lockstep with the CLI schema", () => {
  const schema = JSON.parse(readFileSync(schemaPath, "utf8")) as {
    properties?: Record<string, unknown>;
  };

  function findEnums(node: unknown, out: string[][]): void {
    if (Array.isArray(node)) {
      for (const item of node) findEnums(item, out);
      return;
    }
    if (node && typeof node === "object") {
      const record = node as Record<string, unknown>;
      if (Array.isArray(record.enum) && record.enum.every((v) => typeof v === "string")) {
        out.push(record.enum as string[]);
      }
      for (const value of Object.values(record)) findEnums(value, out);
    }
  }

  const enums: string[][] = [];
  findEnums(schema, enums);

  test("schema verdict enum matches the site vocabulary", () => {
    const verdictEnum = enums.find(
      (e) => e.length === VERDICTS.length && e.every((v) => (VERDICTS as readonly string[]).includes(v)),
    );
    expect(verdictEnum, "no verdict enum found in the result schema").toBeDefined();
    expect([...(verdictEnum as string[])].sort()).toEqual([...VERDICTS].sort());
  });

  test("schema severity enum matches the site vocabulary", () => {
    const severityEnum = enums.find(
      (e) => e.length === SEVERITIES.length && e.every((v) => (SEVERITIES as readonly string[]).includes(v)),
    );
    expect(severityEnum, "no severity enum found in the result schema").toBeDefined();
    expect([...(severityEnum as string[])].sort()).toEqual([...SEVERITIES].sort());
  });
});

describe("no component hardcodes status colors", () => {
  function collectSources(dir: string, out: string[]): void {
    for (const entry of readdirSync(dir).sort()) {
      const full = join(dir, entry);
      const st = statSync(full);
      if (st.isDirectory()) {
        collectSources(full, out);
      } else if (/\.(ts|tsx)$/.test(entry)) {
        out.push(full);
      }
    }
  }

  const appDir = join(siteRoot, "app");
  const componentsDir = join(siteRoot, "components");
  const sources: string[] = [];
  collectSources(appDir, sources);
  collectSources(componentsDir, sources);

  test("there are component sources to check", () => {
    expect(sources.length).toBeGreaterThan(0);
  });

  test("no component references a support token directly", () => {
    const offenders: string[] = [];
    for (const file of sources) {
      const text = readFileSync(file, "utf8");
      if (text.includes("--cds-support-")) offenders.push(file);
    }
    expect(offenders, `support tokens must come from lib/status.ts: ${offenders.join(", ")}`).toEqual([]);
  });

  test("no component hardcodes a hex color", () => {
    const offenders: string[] = [];
    for (const file of sources) {
      const text = readFileSync(file, "utf8");
      if (/#[0-9a-fA-F]{3,8}\b/.test(text)) offenders.push(file);
    }
    expect(offenders, `hex colors must live in the theme layer: ${offenders.join(", ")}`).toEqual([]);
  });
});
