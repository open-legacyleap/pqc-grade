// SPDX-License-Identifier: Apache-2.0
// Tasks 5.1-5.3: manifest/lockfile readers, snapshot schema and unknown
// resolution, and version-boundary behavior.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import {
  buildLibraryScan,
  isCryptoLibrary,
  isKnownCryptoLib,
} from "../src/lib/libraries/index.js";
import {
  parseNpmManifest,
  parseNpmLock,
  parseRequirementsTxt,
  parsePyprojectToml,
  parsePomXml,
  parseGradleBuild,
  parseGoMod,
  parseGoSum,
  mergeDeps,
} from "../src/lib/libraries/manifests.js";
import {
  loadSnapshot,
  resolvePqc,
  lookupPqc,
  cmpVersion,
  snapshotMeta,
} from "../src/lib/libraries/snapshot.js";
import { rootPath } from "../src/lib/pkg-root.js";

const FIX = rootPath("test", "fixtures", "libraries");

function loadProject(name: string): Map<string, string> {
  const dir = join(FIX, name);
  const files = new Map<string, string>();
  const walk = (d: string, prefix: string): void => {
    for (const entry of readdirSync(d)) {
      const full = join(d, entry);
      const rel = prefix ? `${prefix}/${entry}` : entry;
      if (statSync(full).isDirectory()) walk(full, rel);
      else files.set(rel, readFileSync(full, "utf8"));
    }
  };
  walk(dir, "");
  return files;
}

// ---------------------------------------------------------------------------
// 5.1 readers
// ---------------------------------------------------------------------------

test("readers: npm manifest and lockfile parse", () => {
  const manifest = parseNpmManifest(
    JSON.stringify({
      dependencies: { tweetnacl: "^1.0.3" },
      devDependencies: { jsonwebtoken: "^9.0.0" },
    }),
  );
  assert.equal(manifest.length, 2);
  assert.deepEqual(
    manifest.map((d) => [d.name, d.version, d.scope]),
    [
      ["tweetnacl", "1.0.3", "prod"],
      ["jsonwebtoken", "9.0.0", "dev"],
    ],
  );
  const lock = parseNpmLock(
    JSON.stringify({ packages: { "node_modules/tweetnacl": { version: "1.0.3" } } }),
  );
  assert.deepEqual(lock.map((d) => [d.name, d.version]), [["tweetnacl", "1.0.3"]]);
});

test("readers: a requirements-only Python project works", () => {
  const deps = parseRequirementsTxt(
    "# comment\nliboqs-python==0.10.0\nPyJWT==2.8.0\nrequests>=2.31.0\n-r other.txt\n",
  );
  assert.deepEqual(
    deps.map((d) => [d.name, d.version]),
    [
      ["liboqs-python", "0.10.0"],
      ["PyJWT", "2.8.0"],
      ["requests", null],
    ],
  );
});

test("readers: pyproject.toml dependencies parse", () => {
  const toml = [
    "[project]",
    'dependencies = [',
    '  "liboqs-python==0.10.0",',
    '  "requests>=2.31.0",',
    "]",
    "",
    "[tool.poetry.dependencies]",
    'python = "^3.11"',
    'pyjwt = {version = "^2.8.0", optional = true}',
    'rsa = "4.9"',
  ].join("\n");
  const deps = parsePyprojectToml(toml);
  const byName = new Map(deps.map((d) => [d.name.toLowerCase(), d.version]));
  assert.equal(byName.get("liboqs-python"), "0.10.0");
  assert.equal(byName.get("requests"), null);
  assert.equal(byName.get("pyjwt"), "2.8.0");
  assert.equal(byName.get("rsa"), "4.9");
  assert.equal(byName.has("python"), false, "the python marker is not a dependency");
});

test("readers: pom.xml, gradle and go modules parse", () => {
  const pom = parsePomXml(
    "<project><dependencies><dependency><groupId>io.jsonwebtoken</groupId><artifactId>jjwt-api</artifactId><version>0.11.5</version></dependency></dependencies></project>",
  );
  assert.deepEqual(pom.map((d) => [d.name, d.version]), [["io.jsonwebtoken:jjwt-api", "0.11.5"]]);

  const gradle = parseGradleBuild(
    "dependencies {\n  implementation 'com.auth0:java-jwt:4.4.0'\n  testImplementation 'org.bouncycastle:bcprov-jdk15on:1.70'\n}",
  );
  assert.deepEqual(
    gradle.map((d) => [d.name, d.version, d.scope]),
    [
      ["com.auth0:java-jwt", "4.4.0", "prod"],
      ["org.bouncycastle:bcprov-jdk15on", "1.70", "dev"],
    ],
  );

  const go = parseGoMod("module x\n\ngo 1.24\n\nrequire (\n\tgithub.com/cloudflare/circl v1.5.0\n\tgolang.org/x/crypto v0.31.0 // indirect\n)\n");
  assert.equal(go.goVersion, "1.24");
  assert.deepEqual(go.deps.map((d) => [d.name, d.version]), [
    ["github.com/cloudflare/circl", "1.5.0"],
    ["golang.org/x/crypto", "0.31.0"],
  ]);

  const sum = parseGoSum("github.com/cloudflare/circl v1.5.0 h1:abc=\ngolang.org/x/crypto v0.31.0 h1:def=");
  assert.equal(sum.length, 2);
});

test("readers: lockfile versions win over manifest specs when merged", () => {
  const merged = mergeDeps(
    [{ ecosystem: "npm", name: "tweetnacl", version: "1.0.3", scope: "prod", source: "package.json" }],
    [{ ecosystem: "npm", name: "tweetnacl", version: "1.0.4", scope: "prod", source: "package-lock.json" }],
  );
  assert.equal(merged.length, 1);
  assert.equal(merged[0]?.version, "1.0.4");
});

// ---------------------------------------------------------------------------
// 5.1 end-to-end fixture projects
// ---------------------------------------------------------------------------

test("libraries: npm fixture project resolves runtimes and dependencies", () => {
  const { libraries } = buildLibraryScan(loadProject("npm-project"));
  const byName = new Map(libraries.map((l) => [l.name, l]));
  const node = byName.get("node");
  assert.ok(node, "node runtime from engines.node");
  assert.equal(node.pqcPath, "ready", "engines >=24.7.0 meets the 24.7.0 minimum");
  assert.equal(byName.get("@noble/post-quantum")?.pqcPath, "ready");
  assert.equal(byName.get("tweetnacl")?.pqcPath, "none");
  assert.equal(byName.get("jsonwebtoken")?.pqcPath, "none");
});

test("libraries: requirements-only Python project resolves", () => {
  const { libraries, manifestsFound } = buildLibraryScan(loadProject("python-requirements-only"));
  assert.ok(manifestsFound.some((m) => m.endsWith("requirements.txt")));
  const byName = new Map(libraries.map((l) => [l.name.toLowerCase(), l]));
  assert.equal(byName.get("liboqs-python")?.pqcPath, "ready");
  assert.equal(byName.get("pyjwt")?.pqcPath, "none");
  assert.equal(byName.get("rsa")?.pqcPath, "none");
  assert.equal(byName.has("requests"), false, "non-crypto libraries are not reported");
});

test("libraries: maven and gradle fixtures resolve; unlisted libraries are unknown", () => {
  const maven = buildLibraryScan(loadProject("maven-project"));
  const mavenByName = new Map(maven.libraries.map((l) => [l.name, l]));
  assert.equal(mavenByName.get("io.jsonwebtoken:jjwt-api")?.pqcPath, "none");
  assert.equal(
    mavenByName.get("org.bouncycastle:bcprov-jdk18on")?.pqcPath,
    "unknown",
    "bcprov-jdk18on is excluded from the snapshot (unverified) and must be unknown",
  );

  const gradle = buildLibraryScan(loadProject("gradle-project"));
  const gradleByName = new Map(gradle.libraries.map((l) => [l.name, l]));
  assert.equal(gradleByName.get("com.auth0:java-jwt")?.pqcPath, "none");
  assert.equal(gradleByName.get("org.bouncycastle:bcprov-jdk15on")?.pqcPath, "none");
});

test("libraries: go fixture resolves stdlib runtime and circl; x/crypto is unknown", () => {
  const { libraries } = buildLibraryScan(loadProject("go-project"));
  const byName = new Map(libraries.map((l) => [l.name, l]));
  assert.equal(byName.get("go-stdlib")?.pqcPath, "ready", "go 1.24 meets the minimum");
  assert.equal(byName.get("github.com/cloudflare/circl")?.pqcPath, "ready");
  assert.equal(byName.get("golang.org/x/crypto")?.pqcPath, "unknown", "x/crypto is excluded from the snapshot");
});

test("libraries: a Cargo manifest is detected but not examined", () => {
  const { libraries, ecosystemsNotExamined } = buildLibraryScan(loadProject("cargo-project"));
  assert.deepEqual(libraries, []);
  assert.ok(ecosystemsNotExamined.includes("cargo (Rust)"));
});

// ---------------------------------------------------------------------------
// 5.2 snapshot schema and unknown resolution
// ---------------------------------------------------------------------------

test("snapshot: schema — every entry carries a source URL and valid shape", () => {
  const doc = loadSnapshot();
  assert.match(doc.version, /^pqcgrade-pqc-/);
  assert.match(doc.data_date, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(doc.source.length > 100, "the snapshot documents its selection rule and verification log");
  const ecosystems = new Set(["npm", "pypi", "maven", "go"]);
  for (const entry of doc.entries) {
    assert.ok(ecosystems.has(entry.ecosystem), `bad ecosystem ${entry.ecosystem}`);
    assert.ok(entry.package.length > 0);
    assert.ok(["library", "runtime"].includes(entry.kind));
    assert.ok(entry.source_url.startsWith("https://"), `missing source URL for ${entry.package}`);
    assert.ok(Array.isArray(entry.algorithms));
    if (entry.pqc_min_version !== null) {
      assert.match(entry.pqc_min_version, /^\d/, `bad minimum version for ${entry.package}`);
    }
  }
});

test("snapshot: unlisted libraries resolve to unknown, never ready", () => {
  assert.equal(resolvePqc("npm", "some-unlisted-lib", "99.0.0").pqc_path, "unknown");
  assert.equal(resolvePqc("pypi", "not-in-snapshot", "1.0.0").pqc_path, "unknown");
  assert.equal(resolvePqc("go", "example.com/nope", "2.0.0").pqc_path, "unknown");
  assert.equal(lookupPqc("npm", "some-unlisted-lib"), null);
  // A snapshot entry without a resolved version is also unknown.
  assert.equal(resolvePqc("npm", "@noble/post-quantum", null).pqc_path, "unknown");
});

test("snapshot: PyPI names compare under PEP 503 normalisation", () => {
  assert.equal(resolvePqc("pypi", "PyJWT", "2.8.0").pqc_path, "none");
  assert.equal(resolvePqc("pypi", "pyjwt", "2.8.0").pqc_path, "none");
  assert.equal(resolvePqc("pypi", "PyJWT", "2.8.0").package, "PyJWT");
});

test("snapshot: meta exposes version and date for reports", () => {
  const meta = snapshotMeta();
  assert.match(meta.version, /^pqcgrade-pqc-/);
  assert.match(meta.date, /^\d{4}-\d{2}-\d{2}$/);
});

// ---------------------------------------------------------------------------
// 5.3 version boundaries
// ---------------------------------------------------------------------------

test("versions: at-or-above minimum is ready, below is upgrade-required", () => {
  assert.equal(resolvePqc("go", "github.com/cloudflare/circl", "1.5.0").pqc_path, "ready");
  assert.equal(resolvePqc("go", "github.com/cloudflare/circl", "1.6.0").pqc_path, "ready");
  assert.equal(resolvePqc("go", "github.com/cloudflare/circl", "1.4.0").pqc_path, "upgrade-required");
  assert.equal(resolvePqc("npm", "node", "24.7.0").pqc_path, "ready");
  assert.equal(resolvePqc("npm", "node", "24.7.1").pqc_path, "ready");
  assert.equal(resolvePqc("npm", "node", "24.6.9").pqc_path, "upgrade-required");
  assert.equal(resolvePqc("pypi", "liboqs-python", "0.10.0").pqc_path, "ready");
  assert.equal(resolvePqc("pypi", "liboqs-python", "0.9.0").pqc_path, "upgrade-required");
  assert.equal(resolvePqc("npm", "@noble/post-quantum", "0.1.0").pqc_path, "ready");
  assert.equal(resolvePqc("go", "go-stdlib", "1.24").pqc_path, "ready");
  assert.equal(resolvePqc("go", "go-stdlib", "1.23").pqc_path, "upgrade-required");
});

test("versions: cmpVersion is tolerant and never throws", () => {
  assert.equal(cmpVersion("1.24", "1.24.0"), 0);
  assert.equal(cmpVersion("24.7.0", "24.7"), 0);
  assert.equal(cmpVersion("1.5.0", "1.4.0"), 1);
  assert.equal(cmpVersion("0.9", "0.10"), -1);
  assert.equal(cmpVersion("weird", "strange"), 0, "two unparseable versions compare equal");
  assert.equal(cmpVersion("weird", "1.0"), -1, "unparseable segments compare as 0");
});

test("crypto-library detection: known names and snapshot membership", () => {
  assert.equal(isKnownCryptoLib("npm", "crypto-js"), true);
  assert.equal(isKnownCryptoLib("go", "golang.org/x/crypto"), true);
  assert.equal(isKnownCryptoLib("npm", "lodash"), false);
  // Snapshot membership alone makes a library a crypto library.
  assert.equal(isCryptoLibrary("npm", "@noble/post-quantum"), true);
  assert.equal(isCryptoLibrary("go", "github.com/cloudflare/circl"), true);
  assert.equal(isCryptoLibrary("npm", "lodash"), false);
});