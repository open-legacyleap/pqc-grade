// SPDX-License-Identifier: Apache-2.0
// Library surface (task 5.1-5.4; design D8; SEC-13 agility inputs).
//
// Detects crypto libraries from manifests and lockfiles across the four
// covered ecosystems (npm, PyPI, Maven/Gradle, Go modules), resolves each
// against the vendored PQC snapshot, and reports other ecosystems as not
// examined. Pure over file contents: the pipeline supplies what it read.

import type { LibraryEntry } from "../../types.js";
import {
  parseGoMod,
  parseGoSum,
  parseGradleBuild,
  parseGradleLockfile,
  parseNpmLock,
  parseNpmManifest,
  parsePomXml,
  parsePoetryLock,
  parsePyprojectToml,
  parseRequirementsTxt,
  parseYarnLock,
  parsePnpmLock,
  exactVersion,
  mergeDeps,
  type DirectDep,
} from "./manifests.js";
import { lookupPqc, resolvePqc, snapshotMeta } from "./snapshot.js";

// ---------------------------------------------------------------------------
// Crypto-library name knowledge (ported from the upstream reference; see
// THIRD_PARTY.md). A dependency is a crypto library when its name matches
// here OR it has a snapshot entry; snapshot membership alone is enough.
// ---------------------------------------------------------------------------

const KNOWN_CRYPTO_LIBS: Record<string, RegExp> = {
  npm: /^(jose|node-jose|crypto-js|jsrsasign|openpgp|libsodium-wrappers|sodium-native|@peculiar\/webcrypto|@peculiar\/x509|pkijs)$/i,
  pypi: /^(pyjwt|python-jose|jwcrypto|pynacl|pyopenssl|paramiko|authlib|josepy)$/i,
  maven: /^(org\.bouncycastle:.*|io\.jsonwebtoken:jjwt.*|com\.nimbusds:nimbus-jose-jwt|com\.auth0:java-jwt|com\.google\.crypto\.tink:tink.*|org\.conscrypt:.*)$/i,
  go: /^(golang\.org\/x\/crypto|github\.com\/golang-jwt\/jwt.*|github\.com\/lestrrat-go\/jwx.*|github\.com\/go-jose\/go-jose.*|gopkg\.in\/square\/go-jose.*)$/i,
};

/** Whether a (ecosystem, name) pair matches the known crypto-library names. */
export function isKnownCryptoLib(ecosystem: string, name: string): boolean {
  return KNOWN_CRYPTO_LIBS[ecosystem]?.test(name) ?? false;
}

/** Whether a (ecosystem, name) pair is a crypto library: known name or snapshot entry. */
export function isCryptoLibrary(ecosystem: string, name: string): boolean {
  return isKnownCryptoLib(ecosystem, name) || lookupPqc(ecosystem, name) !== null;
}

// ---------------------------------------------------------------------------
// Manifest discovery over a set of file contents
// ---------------------------------------------------------------------------

/** Ecosystems whose manifests exist but are not examined in v1. */
const NOT_EXAMINED_MANIFESTS: Array<{ pattern: RegExp; ecosystem: string }> = [
  { pattern: /(^|\/)Cargo\.toml$/, ecosystem: "cargo (Rust)" },
  { pattern: /(^|\/)Cargo\.lock$/, ecosystem: "cargo (Rust)" },
  { pattern: /(^|\/)Gemfile($|\.)|(^|\/)Gemfile\.lock$/, ecosystem: "RubyGems" },
  { pattern: /(^|\/)composer\.(json|lock)$/, ecosystem: "Packagist" },
  { pattern: /\.csproj$|(^|\/)packages\.config$/, ecosystem: "NuGet" },
  { pattern: /(^|\/)pubspec\.yaml$/, ecosystem: "Pub" },
  { pattern: /(^|\/)mix\.exs$/, ecosystem: "Hex" },
];

export interface LibraryScanOutput {
  libraries: LibraryEntry[];
  /** Manifest/lockfile files that were parsed. */
  manifestsFound: string[];
  /** Ecosystems detected but not examined in v1. */
  ecosystemsNotExamined: string[];
}

function basename(path: string): string {
  return path.split("/").pop() ?? path;
}

/**
 * Build the library scan from a map of repository-relative path -> file
 * content. Reads npm, PyPI, Maven/Gradle and Go manifests and lockfiles;
 * other ecosystems are reported as not examined.
 */
export function buildLibraryScan(fileContents: Map<string, string>): LibraryScanOutput {
  const manifestsFound: string[] = [];
  const notExamined = new Set<string>();
  const npmManifest: DirectDep[] = [];
  const npmLock: DirectDep[] = [];
  const pypiManifest: DirectDep[] = [];
  const pypiLock: DirectDep[] = [];
  const mavenManifest: DirectDep[] = [];
  const mavenLock: DirectDep[] = [];
  const goManifest: DirectDep[] = [];
  const goLock: DirectDep[] = [];
  let goVersion: string | null = null;
  let nodeEngines: string | null = null;

  for (const [path, content] of fileContents) {
    const base = basename(path);
    let handled = false;

    if (base === "package.json") {
      npmManifest.push(...parseNpmManifest(content, path));
      try {
        const engines = (JSON.parse(content) as { engines?: { node?: string } }).engines?.node;
        if (engines) nodeEngines = engines;
      } catch {
        // ignore malformed package.json for engines
      }
      manifestsFound.push(path);
      handled = true;
    } else if (base === "package-lock.json" || base === "npm-shrinkwrap.json") {
      npmLock.push(...parseNpmLock(content, path));
      manifestsFound.push(path);
      handled = true;
    } else if (base === "yarn.lock") {
      npmLock.push(...parseYarnLock(content, path));
      manifestsFound.push(path);
      handled = true;
    } else if (base === "pnpm-lock.yaml") {
      npmLock.push(...parsePnpmLock(content, path));
      manifestsFound.push(path);
      handled = true;
    } else if (/^requirements[^/]*\.txt$/.test(base) || base === "requirements.txt") {
      pypiManifest.push(...parseRequirementsTxt(content, path));
      manifestsFound.push(path);
      handled = true;
    } else if (base === "pyproject.toml") {
      pypiManifest.push(...parsePyprojectToml(content, path));
      manifestsFound.push(path);
      handled = true;
    } else if (base === "poetry.lock" || base === "uv.lock") {
      pypiLock.push(...parsePoetryLock(content, path));
      manifestsFound.push(path);
      handled = true;
    } else if (base === "pom.xml") {
      mavenManifest.push(...parsePomXml(content, path));
      manifestsFound.push(path);
      handled = true;
    } else if (base === "build.gradle" || base === "build.gradle.kts") {
      mavenManifest.push(...parseGradleBuild(content, path));
      manifestsFound.push(path);
      handled = true;
    } else if (base === "gradle.lockfile" || base === "dependencies.lock") {
      mavenLock.push(...parseGradleLockfile(content, path));
      manifestsFound.push(path);
      handled = true;
    } else if (base === "go.mod") {
      const info = parseGoMod(content, path);
      goManifest.push(...info.deps);
      if (info.goVersion) goVersion = info.goVersion;
      manifestsFound.push(path);
      handled = true;
    } else if (base === "go.sum") {
      goLock.push(...parseGoSum(content, path));
      manifestsFound.push(path);
      handled = true;
    }

    if (!handled) {
      for (const { pattern, ecosystem } of NOT_EXAMINED_MANIFESTS) {
        if (pattern.test(path)) {
          notExamined.add(ecosystem);
          break;
        }
      }
    }
  }

  const npm = mergeDeps(npmManifest, npmLock);
  const pypi = mergeDeps(pypiManifest, pypiLock);
  const maven = mergeDeps(mavenManifest, mavenLock);
  const go = mergeDeps(goManifest, goLock);

  const libraries: LibraryEntry[] = [];
  const seen = new Set<string>();
  const addLibrary = (entry: LibraryEntry): void => {
    const key = `${entry.ecosystem}\u0000${entry.name.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    libraries.push(entry);
  };

  // Runtimes declared by the manifests.
  if (goVersion && lookupPqc("go", "go-stdlib")) {
    const r = resolvePqc("go", "go-stdlib", goVersion);
    addLibrary({
      ecosystem: "go",
      name: "go-stdlib",
      version: goVersion,
      crypto: true,
      kind: "runtime",
      pqcPath: r.pqc_path,
      ...(r.pqc_min_version ? { snapshotMinVersion: r.pqc_min_version } : {}),
      ...(r.source_url ? { snapshotSourceUrl: r.source_url } : {}),
    });
  }
  if (nodeEngines && lookupPqc("npm", "node")) {
    const v = exactVersion(nodeEngines);
    const r = resolvePqc("npm", "node", v);
    addLibrary({
      ecosystem: "npm",
      name: "node",
      ...(v ? { version: v } : {}),
      crypto: true,
      kind: "runtime",
      pqcPath: r.pqc_path,
      ...(r.pqc_min_version ? { snapshotMinVersion: r.pqc_min_version } : {}),
      ...(r.source_url ? { snapshotSourceUrl: r.source_url } : {}),
    });
  }

  for (const dep of [...npm, ...pypi, ...maven, ...go]) {
    if (!isCryptoLibrary(dep.ecosystem, dep.name)) continue;
    const r = resolvePqc(dep.ecosystem, dep.name, dep.version);
    addLibrary({
      ecosystem: dep.ecosystem,
      name: dep.name,
      ...(dep.version ? { version: dep.version } : {}),
      crypto: true,
      kind: "library",
      pqcPath: r.pqc_path,
      ...(r.pqc_min_version ? { snapshotMinVersion: r.pqc_min_version } : {}),
      ...(r.source_url ? { snapshotSourceUrl: r.source_url } : {}),
    });
  }

  libraries.sort((a, b) => a.ecosystem.localeCompare(b.ecosystem) || a.name.localeCompare(b.name));
  return {
    libraries,
    manifestsFound: manifestsFound.sort(),
    ecosystemsNotExamined: [...notExamined].sort(),
  };
}

export { snapshotMeta };