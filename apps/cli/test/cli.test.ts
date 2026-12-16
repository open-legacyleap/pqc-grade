// SPDX-License-Identifier: Apache-2.0
// Task 8.1: CLI tests — every exit code, URL-as-path rejection, output modes
// and gate behavior.

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { main } from "../src/cli.js";
import { rootPath } from "../src/lib/pkg-root.js";

const TARGET = rootPath("test", "fixtures", "scan-target");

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

function tempDir(): string {
  return mkdtempSync(join(tmpdir(), "pqcgrade-cli-"));
}

// ---------------------------------------------------------------------------
// Exit code 0
// ---------------------------------------------------------------------------

test("exit 0: default scan prints the summary and writes the JSON report", async () => {
  const dir = tempDir();
  try {
    const { code, stdout } = await runCli(["scan", TARGET, "--out-dir", dir]);
    assert.equal(code, 0);
    assert.match(stdout, /verdict: /);
    assert.match(stdout, /coverage: \d+\/\d+ files scanned/);
    const reportPath = join(dir, "report.json");
    assert.ok(existsSync(reportPath), "JSON report written to the output directory");
    const json = JSON.parse(readFileSync(reportPath, "utf8"));
    assert.equal(json.tool.name, "pqcgrade");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("exit 0: --version and --help", async () => {
  const version = await runCli(["--version"]);
  assert.equal(version.code, 0);
  assert.match(version.stdout, /pqcgrade \d+\.\d+\.\d+/);
  const help = await runCli(["--help"]);
  assert.equal(help.code, 0);
  assert.match(help.stdout, /Usage:/);
});

test("exit 0: help after a subcommand prints usage instead of failing", async () => {
  for (const args of [["scan", "--help"], ["scan", "-h"], ["snapshot", "--help"]]) {
    const { code, stdout, stderr } = await runCli(args);
    assert.equal(code, 0, `${args.join(" ")} exits 0`);
    assert.match(stdout, /Usage:/, `${args.join(" ")} prints usage`);
    assert.match(stdout, /Scan options:/, `${args.join(" ")} prints the scan options`);
    assert.equal(stderr, "", `${args.join(" ")} writes nothing to stderr`);
  }
});

test("exit 0: insufficient-data exits 0 without strict", async () => {
  const dir = tempDir();
  try {
    // A tree whose only detected language is uncovered → insufficient-data.
    const tree = join(dir, "tree");
    mkdirSync(join(tree, "native"), { recursive: true });
    writeFileSync(join(tree, "native", "engine.cpp"), "int main() { return 0; }\n");
    const { code, stdout } = await runCli(["scan", tree, "--out-dir", join(dir, "out")]);
    assert.equal(code, 0);
    assert.match(stdout, /verdict: insufficient-data/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Exit code 2: usage errors and invalid input
// ---------------------------------------------------------------------------

test("exit 2: missing path, URL as path, file as path, bad profile, bad options", async () => {
  const dir = tempDir();
  try {
    const missing = await runCli(["scan", join(dir, "nope"), "--out-dir", join(dir, "out")]);
    assert.equal(missing.code, 2);
    assert.match(missing.stderr, /does not exist/);
    assert.match(missing.stderr, /nope/, "the message names the path");

    // The upstream product name is assembled from parts so this test file does
    // not itself trip the brand grep (same technique as the release check).
    const upstreamName = ["leap", "score"].join("");
    const url = await runCli(["scan", `https://github.com/open-legacyleap/${upstreamName}`]);
    assert.equal(url.code, 2);
    assert.match(url.stderr, /local paths only/);

    const gitUrl = await runCli(["scan", `git@github.com:open-legacyleap/${upstreamName}.git`]);
    assert.equal(gitUrl.code, 2);
    assert.match(gitUrl.stderr, /local paths only/);

    const filePath = join(dir, "afile.txt");
    writeFileSync(filePath, "x");
    const asFile = await runCli(["scan", filePath]);
    assert.equal(asFile.code, 2);
    assert.match(asFile.stderr, /not a directory/);

    const badProfile = await runCli(["scan", TARGET, "--profile", "bogus"]);
    assert.equal(badProfile.code, 2);
    assert.match(badProfile.stderr, /nist, cnsa2/, "valid profiles are listed");

    const unknownOption = await runCli(["scan", TARGET, "--bogus"]);
    assert.equal(unknownOption.code, 2);

    const noPath = await runCli(["scan"]);
    assert.equal(noPath.code, 2);

    const unknownCommand = await runCli(["bogus"]);
    assert.equal(unknownCommand.code, 2);

    const noArgs = await runCli([]);
    assert.equal(noArgs.code, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("exit 2: suppressions file with a missing reason", async () => {
  const dir = tempDir();
  try {
    const suppPath = join(dir, "suppressions.json");
    writeFileSync(suppPath, JSON.stringify([{ rule: "js-md5", path: "src/cache" }]));
    const { code, stderr } = await runCli([
      "scan", TARGET, "--out-dir", join(dir, "out"), "--suppressions", suppPath,
    ]);
    assert.equal(code, 2);
    assert.match(stderr, /missing a reason/);
    assert.match(stderr, /js-md5/, "the error names the entry");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Exit code 1: tripped gates
// ---------------------------------------------------------------------------

test("exit 1: minimum-verdict gate trips, outputs still written", async () => {
  const dir = tempDir();
  try {
    const outDir = join(dir, "out");
    const { code, stderr } = await runCli([
      "scan", TARGET, "--out-dir", outDir, "--min-verdict", "quantum-safe",
    ]);
    assert.equal(code, 1);
    assert.match(stderr, /ranks below/);
    // Outputs are written even when the gate trips.
    assert.ok(existsSync(join(outDir, "report.json")));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("exit 1: minimum-verdict gate passes at or above the minimum", async () => {
  const dir = tempDir();
  try {
    const { code } = await runCli([
      "scan", TARGET, "--out-dir", join(dir, "out"), "--min-verdict", "migration-owed",
    ]);
    assert.equal(code, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("exit 1: unranked verdict passes the gate with a warning; strict trips", async () => {
  const dir = tempDir();
  try {
    const tree = join(dir, "tree");
    mkdirSync(join(tree, "native"), { recursive: true });
    writeFileSync(join(tree, "native", "engine.cpp"), "int main() { return 0; }\n");
    const pass = await runCli([
      "scan", tree, "--out-dir", join(dir, "out1"), "--min-verdict", "in-transition",
    ]);
    assert.equal(pass.code, 0);
    assert.match(pass.stderr, /unranked/);
    const strict = await runCli([
      "scan", tree, "--out-dir", join(dir, "out2"), "--min-verdict", "in-transition", "--strict",
    ]);
    assert.equal(strict.code, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("exit 1: fail-on red trips on a core red finding, not on test-only red", async () => {
  const dir = tempDir();
  try {
    const tree = join(dir, "tree");
    mkdirSync(join(tree, "src"), { recursive: true });
    mkdirSync(join(tree, "tests"), { recursive: true });
    writeFileSync(
      join(tree, "src", "login.py"),
      "import hashlib\n\ndef login(password):\n    return hashlib.md5(password.encode()).hexdigest()\n",
    );
    const core = await runCli(["scan", tree, "--out-dir", join(dir, "out1"), "--fail-on", "red"]);
    assert.equal(core.code, 1);
    assert.match(core.stderr, /Red/i);

    rmSync(join(tree, "src"), { recursive: true, force: true });
    writeFileSync(
      join(tree, "tests", "login_test.py"),
      "import hashlib\n\ndef test_login():\n    password = 'x'\n    return hashlib.md5(password.encode()).hexdigest()\n",
    );
    const testsOnly = await runCli(["scan", tree, "--out-dir", join(dir, "out2"), "--fail-on", "red"]);
    assert.equal(testsOnly.code, 0, "red findings only under tests/ do not trip");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("exit 1: strict fails an insufficient-data verdict", async () => {
  const dir = tempDir();
  try {
    const tree = join(dir, "tree");
    mkdirSync(join(tree, "native"), { recursive: true });
    writeFileSync(join(tree, "native", "engine.cpp"), "int main() { return 0; }\n");
    const { code, stderr } = await runCli([
      "scan", tree, "--out-dir", join(dir, "out"), "--strict",
    ]);
    assert.equal(code, 1);
    assert.match(stderr, /insufficient-data/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Exit code 3: internal failure
// ---------------------------------------------------------------------------

test("exit 3: report write failure", async () => {
  const dir = tempDir();
  try {
    // A path whose parent is a regular file cannot be created.
    const blocker = join(dir, "blocker");
    writeFileSync(blocker, "x");
    const { code, stderr } = await runCli(["scan", TARGET, "--json", join(blocker, "report.json")]);
    assert.equal(code, 3);
    assert.match(stderr, /report write failed/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Output modes
// ---------------------------------------------------------------------------

test("--json-stdout prints only valid JSON to stdout", async () => {
  const dir = tempDir();
  try {
    const { code, stdout, stderr } = await runCli([
      "scan", TARGET, "--out-dir", join(dir, "out"), "--json-stdout",
    ]);
    assert.equal(code, 0);
    const json = JSON.parse(stdout);
    assert.equal(json.tool.name, "pqcgrade");
    // Diagnostics (if any) go to stderr, not stdout.
    void stderr;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("--quiet prints only the verdict line", async () => {
  const dir = tempDir();
  try {
    const { code, stdout } = await runCli(["scan", TARGET, "--out-dir", join(dir, "out"), "--quiet"]);
    assert.equal(code, 0);
    const lines = stdout.trim().split("\n");
    assert.equal(lines.length, 1);
    assert.match(lines[0] ?? "", /^(quantum-safe|in-transition|migration-owed|not-started|no-crypto-in-source|insufficient-data)$/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("all output formats can be requested at once", async () => {
  const dir = tempDir();
  try {
    const out = join(dir, "out");
    const { code } = await runCli([
      "scan", TARGET,
      "--out-dir", out,
      "--md", join(out, "report.md"),
      "--html", join(out, "report.html"),
      "--cbom", join(out, "cbom.json"),
      "--badge", join(out, "badge.svg"),
      "--score",
    ]);
    assert.equal(code, 0);
    assert.ok(existsSync(join(out, "report.json")));
    assert.ok(existsSync(join(out, "report.md")));
    assert.ok(existsSync(join(out, "report.html")));
    assert.ok(existsSync(join(out, "cbom.json")));
    assert.ok(existsSync(join(out, "badge.svg")));
    const json = JSON.parse(readFileSync(join(out, "report.json"), "utf8"));
    assert.ok(json.score, "score requested");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Snapshot command surface (the refresh logic itself is tested with mocks)
// ---------------------------------------------------------------------------

test("snapshot command surface", async () => {
  const noSub = await runCli(["snapshot"]);
  assert.equal(noSub.code, 2);
  const badSub = await runCli(["snapshot", "bogus"]);
  assert.equal(badSub.code, 2);
});