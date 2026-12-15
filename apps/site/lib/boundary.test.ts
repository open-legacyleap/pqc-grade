// SPDX-License-Identifier: Apache-2.0
// @vitest-environment node
// Holds the site-boundary contract (change pqcgrade-web-site, task 4.1):
// the served graph never reaches CLI code and never imports
// filesystem/child-process APIs. The check itself lives in
// tooling/checks/site-boundary.ts (build tooling); these tests exercise
// its scanDir against the real site and against violation fixtures.

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, test } from "vitest";

import { scanDir } from "../../../tooling/checks/site-boundary";

const siteRoot = fileURLToPath(new URL("..", import.meta.url));

describe("site boundary check", () => {
  test("the real site is clean", () => {
    const violations = scanDir(join(siteRoot, "app"));
    const libViolations = scanDir(join(siteRoot, "lib"));
    const componentViolations = scanDir(join(siteRoot, "components"));
    expect(violations).toEqual([]);
    expect(libViolations).toEqual([]);
    expect(componentViolations).toEqual([]);
  });

  describe("violation fixtures", () => {
    let fixtureDir: string;

    beforeAll(() => {
      fixtureDir = mkdtempSync(join(tmpdir(), "site-boundary-"));
      writeFileSync(
        join(fixtureDir, "bad-fs.ts"),
        'import { readFileSync } from "fs";\nexport const x = readFileSync;\n',
      );
      writeFileSync(
        join(fixtureDir, "bad-child-process.ts"),
        'import { execSync } from "node:child_process";\nexport const y = execSync;\n',
      );
      writeFileSync(
        join(fixtureDir, "bad-side-effect.ts"),
        'import "fs";\n',
      );
      writeFileSync(
        join(fixtureDir, "good.ts"),
        'import type { Something } from "@/lib/envelope";\nexport const z: unknown = null;\n',
      );
      writeFileSync(
        join(fixtureDir, "good-excluded.test.ts"),
        'import { readFileSync } from "node:fs";\nexport const t = readFileSync;\n',
      );
    });

    afterAll(() => {
      rmSync(fixtureDir, { recursive: true, force: true });
    });

    test("flags fs and child_process imports in any form", () => {
      const violations = scanDir(fixtureDir);
      const rules = violations.map((v) => `${v.file.split("/").pop()}:${v.rule}`);
      expect(rules).toContain("bad-fs.ts:node-io");
      expect(rules).toContain("bad-child-process.ts:node-io");
      expect(rules).toContain("bad-side-effect.ts:node-io");
    });

    test("does not flag clean sources or test files", () => {
      const violations = scanDir(fixtureDir);
      const files = violations.map((v) => v.file.split("/").pop());
      expect(files).not.toContain("good.ts");
      expect(files).not.toContain("good-excluded.test.ts");
    });

    test("flags CLI package imports but allows type-only ones", () => {
      const dir = mkdtempSync(join(tmpdir(), "site-boundary-cli-"));
      try {
        writeFileSync(
          join(dir, "bad-package.ts"),
          'import { something } from "pqcgrade";\nexport const x = something;\n',
        );
        writeFileSync(
          join(dir, "good-type-only.ts"),
          'import type { VerdictValue } from "pqcgrade";\nexport type V = VerdictValue;\n',
        );
        const violations = scanDir(dir);
        const files = violations.map((v) => v.file.split("/").pop());
        expect(files).toContain("bad-package.ts");
        expect(files).not.toContain("good-type-only.ts");
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });
  });
});
