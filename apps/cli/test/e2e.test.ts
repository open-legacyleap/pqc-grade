// SPDX-License-Identifier: Apache-2.0
// Task 8.5: end-to-end scan of the mixed fixture repository under both
// profiles, checking every output file. Verifies the verdict, coverage and
// not-examined statements are present in all formats, that the two profiles
// agree on the inventory (pqc-readiness-verdict spec: "Same scan, two
// profiles"), and that repeated scans with a fixed clock are deterministic.

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Ajv } from "ajv";

import { main } from "../src/cli.js";
import { runScan } from "../src/lib/scan.js";
import { renderJsonReport } from "../src/lib/output/json.js";
import { renderMarkdownReport } from "../src/lib/output/markdown.js";
import { renderHtmlReport } from "../src/lib/output/html.js";
import { renderCbom } from "../src/lib/output/cbom.js";
import { renderBadgeSvg } from "../src/lib/output/badge.js";
import { rootPath } from "../src/lib/pkg-root.js";
import { NOT_EXAMINED_SURFACES, type Profile } from "../src/types.js";

const TARGET = rootPath("test", "fixtures", "e2e-target");
const PROFILES: readonly Profile[] = ["nist", "cnsa2"];

const resultSchema = JSON.parse(readFileSync(rootPath("schemas", "result.schema.json"), "utf8"));
const ajv = new Ajv({ allErrors: true, strict: false });
const validateResult = ajv.compile(resultSchema);

async function runCli(args: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  let stdout = "";
  let stderr = "";
  const code = await main(args, {
    stdout: (text) => {
      stdout += text;
    },
    stderr: (text) => {
      stderr += text;
    },
  });
  return { code, stdout, stderr };
}

interface E2ERun {
  dir: string;
  code: number;
  stdout: string;
}

async function scanUnder(profile: Profile): Promise<E2ERun> {
  const dir = mkdtempSync(join(tmpdir(), "pqcgrade-e2e-"));
  const { code, stdout } = await runCli([
    "scan",
    TARGET,
    "--profile",
    profile,
    "--score",
    "--out-dir",
    dir,
    "--md",
    join(dir, "report.md"),
    "--html",
    join(dir, "report.html"),
    "--cbom",
    join(dir, "bom.json"),
    "--badge",
    join(dir, "badge.svg"),
  ]);
  return { dir, code, stdout };
}

const RANKED = new Set(["quantum-safe", "in-transition", "migration-owed", "not-started"]);

interface ResultJson {
  verdict: { verdict: string };
  profile: string;
  coverage: {
    filesScanned: number;
    filesTotal: number;
    notExamined: string[];
    uncoveredLanguages: { language: string; fileCount: number }[];
  };
  inventory: Record<string, unknown>[];
  findings: Record<string, unknown>[];
}

interface BomJson {
  bomFormat: string;
  specVersion: string;
  metadata: { properties: { name: string; value: string }[] };
  components: unknown[];
}

for (const profile of PROFILES) {
  test(`e2e ${profile}: every output file is written and carries verdict, coverage and not-examined`, async () => {
    const run = await scanUnder(profile);
    try {
      assert.equal(run.code, 0, `scan exited ${run.code}; stderr-free run expected`);
      assert.match(run.stdout, new RegExp(`verdict: [a-z-]+ \\(profile: ${profile}\\)`));

      // Every requested output exists and is non-empty.
      const files = ["report.json", "report.md", "report.html", "bom.json", "badge.svg"];
      for (const file of files) {
        const path = join(run.dir, file);
        assert.ok(existsSync(path), `${file} was written`);
        assert.ok(readFileSync(path, "utf8").length > 0, `${file} is non-empty`);
      }

      // JSON: schema-valid, verdict, coverage counts and the not-examined
      // list (which must always contain every surface, never result-dependent).
      const json = JSON.parse(readFileSync(join(run.dir, "report.json"), "utf8")) as ResultJson;
      assert.ok(
        validateResult(json),
        `JSON validates against the result schema: ${ajv.errors?.map((e) => e.message).join("; ")}`,
      );
      assert.ok(RANKED.has(json.verdict.verdict), `ranked verdict, got ${json.verdict.verdict}`);
      assert.equal(json.profile, profile);
      assert.equal(typeof json.coverage.filesScanned, "number");
      assert.equal(typeof json.coverage.filesTotal, "number");
      assert.ok(json.coverage.filesScanned > 0, "the mixed fixture was scanned");
      assert.deepEqual(json.coverage.notExamined, [...NOT_EXAMINED_SURFACES], "notExamined lists every surface");
      assert.ok(
        json.coverage.uncoveredLanguages.some((u: { language: string }) => u.language === "cpp"),
        "the C++ file is reported as an uncovered language",
      );

      // Markdown: verdict, coverage and not-examined statements.
      const md = readFileSync(join(run.dir, "report.md"), "utf8");
      assert.match(md, new RegExp(`\\*\\*Verdict:\\*\\* [a-z-]+ \\(profile: ${profile}\\)`));
      assert.match(md, /Files scanned: \d+ of \d+ candidates/);
      assert.match(md, /Not examined:/);
      assert.match(md, /Uncovered languages: cpp/);
      for (const surface of json.coverage.notExamined as string[]) {
        assert.ok(md.includes(surface), `markdown lists not-examined surface '${surface}'`);
      }

      // HTML: the same three statements.
      const html = readFileSync(join(run.dir, "report.html"), "utf8");
      assert.ok(html.includes(json.verdict.verdict), "html states the verdict");
      assert.match(html, /Files scanned/);
      assert.match(html, /Not examined/);
      for (const surface of json.coverage.notExamined as string[]) {
        assert.ok(html.includes(surface), `html lists not-examined surface '${surface}'`);
      }

      // CBOM: the CBOM carries the inventory, not the verdict; its honesty
      // properties state coverage and the not-examined surfaces.
      const bom = JSON.parse(readFileSync(join(run.dir, "bom.json"), "utf8")) as BomJson;
      assert.equal(bom.bomFormat, "CycloneDX");
      assert.equal(bom.specVersion, "1.6");
      const props = new Map(
        (bom.metadata.properties as { name: string; value: string }[]).map((p) => [p.name, p.value]),
      );
      assert.equal(props.get("pqcgrade:files-scanned"), `${json.coverage.filesScanned}/${json.coverage.filesTotal}`);
      assert.equal(props.get("pqcgrade:not-examined"), (json.coverage.notExamined as string[]).join("; "));
      assert.ok((props.get("pqcgrade:uncovered-languages") ?? "").includes("cpp"));
      assert.ok((bom.components as unknown[]).length > 0, "the CBOM carries inventory components");

      // Badge: written for a ranked verdict and states it accessibly.
      const badge = readFileSync(join(run.dir, "badge.svg"), "utf8");
      assert.ok(badge.includes(json.verdict.verdict), "badge states the verdict");
      assert.match(badge, /aria-labelledby/, "badge has accessible text");
    } finally {
      rmSync(run.dir, { recursive: true, force: true });
    }
  });
}

test("e2e: both profiles agree on the inventory; only statuses, strength and verdict may differ", async () => {
  const runs = new Map<Profile, E2ERun>();
  try {
    for (const profile of PROFILES) runs.set(profile, await scanUnder(profile));

    const inventoryOf = (dir: string): unknown => {
      const json = JSON.parse(readFileSync(join(dir, "report.json"), "utf8")) as ResultJson;
      return json.inventory.map((e: Record<string, unknown>) => ({
        algorithm: e.algorithm,
        family: e.family,
        paramSet: e.paramSet ?? null,
        countsByUse: e.countsByUse,
        countsByPathClass: e.countsByPathClass,
      }));
    };

    const nist = inventoryOf(runs.get("nist")!.dir);
    const cnsa = inventoryOf(runs.get("cnsa2")!.dir);
    assert.deepEqual(nist, cnsa, "the inventory is identical under both profiles");

    const findingsOf = (dir: string): Record<string, unknown>[] => {
      const json = JSON.parse(readFileSync(join(dir, "report.json"), "utf8")) as ResultJson;
      return json.findings.map((f: Record<string, unknown>) => ({
        rule: f.rule,
        algorithm: f.algorithm,
        file: f.file,
        line: f.line,
        severity: f.severity ?? null,
        weakness: f.weakness ?? null,
      }));
    };

    // Spec scenario (pqc-readiness-verdict, Strength): the CNSA 2.0-only
    // Yellow classes (AES-128, SHA-256 in signatures/KDF, P-256) are raised
    // only under CNSA 2.0. Under NIST they appear in the inventory only.
    const CNSA_YELLOW_WEAKNESSES = new Set([
      "aes-128",
      "sha256-in-signature",
      "sha256-in-kdf",
      "p-256",
    ]);
    const isCnsaYellow = (f: Record<string, unknown>): boolean =>
      f.severity === "yellow" && CNSA_YELLOW_WEAKNESSES.has(String(f.weakness));

    // The fixture uses P-256 and RS256/SHA256withRSA: CNSA 2.0 must raise
    // the Yellow classes, NIST must raise none of them.
    const cnsaFindings = findingsOf(runs.get("cnsa2")!.dir) as Record<string, unknown>[];
    const nistFindings = findingsOf(runs.get("nist")!.dir) as Record<string, unknown>[];
    assert.ok(
      cnsaFindings.some(isCnsaYellow),
      "CNSA 2.0 raises the Yellow strength classes",
    );
    assert.equal(
      nistFindings.filter(isCnsaYellow).length,
      0,
      "NIST raises no Yellow strength finding for the CNSA-only classes",
    );
    // The algorithms stay in the inventory under NIST ("appears only in the
    // inventory"): the fixture's P-256 use is inventoried under both profiles.
    assert.ok(
      (nist as Record<string, unknown>[]).some((e) => e.algorithm === "P-256"),
      "P-256 appears in the NIST inventory",
    );

    // Everything else is identical: the profile changes evaluation, not
    // detection.
    const stripCnsaYellow = (fs: Record<string, unknown>[]) => fs.filter((f) => !isCnsaYellow(f));
    assert.deepEqual(stripCnsaYellow(nistFindings), stripCnsaYellow(cnsaFindings));
  } finally {
    for (const run of runs.values()) rmSync(run.dir, { recursive: true, force: true });
  }
});

test("e2e: determinism — repeated scans with a fixed clock are byte-identical", () => {
  const options = { root: TARGET, profile: "nist" as Profile, scanTime: "2026-12-15T00:00:00.000Z" };
  const first = runScan(options).result;
  const second = runScan(options).result;
  assert.equal(renderJsonReport(first), renderJsonReport(second));
  assert.equal(renderMarkdownReport(first), renderMarkdownReport(second));
  assert.equal(renderHtmlReport(first), renderHtmlReport(second));
  assert.equal(renderCbom(first), renderCbom(second));
  assert.equal(renderBadgeSvg(first), renderBadgeSvg(second));
});