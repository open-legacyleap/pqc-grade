// SPDX-License-Identifier: Apache-2.0
// Manifest and lockfile readers (task 5.1; design D8: small hand-written
// readers, zero dependencies).
//
// Covered ecosystems: npm (package.json + package-lock.json), PyPI
// (requirements.txt + pyproject.toml + poetry.lock), Maven/Gradle (pom.xml +
// build.gradle(.kts) + gradle.lockfile) and Go modules (go.mod + go.sum).
// Other ecosystems are reported as not examined.
//
// Exact versions come from lockfiles where available; manifest-only ranges
// yield version null (resolution then degrades to unknown, never a guess).

export type EcosystemKey = "npm" | "pypi" | "maven" | "go";

export interface DirectDep {
  ecosystem: EcosystemKey;
  /** npm: package name; pypi: project name; maven: groupId:artifactId; go: module path. */
  name: string;
  /** Exact version when known (lockfile); otherwise the manifest spec or null. */
  version: string | null;
  scope: "prod" | "dev";
  /** Manifest or lockfile the dependency was read from. */
  source: string;
}

export interface GoModInfo {
  deps: DirectDep[];
  /** The `go X.Y` directive, when present. */
  goVersion: string | null;
}

// ---------------------------------------------------------------------------
// npm
// ---------------------------------------------------------------------------

/** Parse package.json dependencies. */
export function parseNpmManifest(text: string, source = "package.json"): DirectDep[] {
  let pkg: {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
    optionalDependencies?: Record<string, string>;
  };
  try {
    pkg = JSON.parse(text);
  } catch {
    return [];
  }
  const out: DirectDep[] = [];
  const add = (record: Record<string, string> | undefined, scope: "prod" | "dev"): void => {
    for (const [name, spec] of Object.entries(record ?? {})) {
      out.push({ ecosystem: "npm", name, version: exactVersion(spec), scope, source });
    }
  };
  add(pkg.dependencies, "prod");
  add(pkg.optionalDependencies, "prod");
  add(pkg.devDependencies, "dev");
  return out;
}

/** Parse package-lock.json (v2/v3 `packages` map, with v1 `dependencies` fallback). */
export function parseNpmLock(text: string, source = "package-lock.json"): DirectDep[] {
  let lock: {
    packages?: Record<string, { version?: string; dev?: boolean }>;
    dependencies?: Record<string, { version?: string; dev?: boolean }>;
  };
  try {
    lock = JSON.parse(text);
  } catch {
    return [];
  }
  const out: DirectDep[] = [];
  if (lock.packages) {
    for (const [key, info] of Object.entries(lock.packages)) {
      if (!key.startsWith("node_modules/")) continue;
      const name = key.slice("node_modules/".length);
      if (name.includes("node_modules/")) continue; // nested; keep top-level only
      if (!info.version) continue;
      out.push({
        ecosystem: "npm",
        name,
        version: info.version,
        scope: info.dev ? "dev" : "prod",
        source,
      });
    }
    return out;
  }
  if (lock.dependencies) {
    for (const [name, info] of Object.entries(lock.dependencies)) {
      if (!info.version) continue;
      out.push({ ecosystem: "npm", name, version: info.version, scope: info.dev ? "dev" : "prod", source });
    }
  }
  return out;
}

/** Exact version from a semver-ish spec (`^1.2.3`, `~1.2`, `>=1.2.3`), else null. */
export function exactVersion(spec: string): string | null {
  const m = /(\d+(?:\.\d+){0,3})/.exec(spec.replace(/^[\^~>=<\s]*/, ""));
  return m?.[1] ?? null;
}

/** Parse yarn.lock (v1): selector lines followed by `version "X.Y.Z"`. */
export function parseYarnLock(text: string, source = "yarn.lock"): DirectDep[] {
  const out: DirectDep[] = [];
  let currentNames: string[] = [];
  const flush = (version: string | null): void => {
    for (const name of currentNames) {
      out.push({ ecosystem: "npm", name, version, scope: "prod", source });
    }
    currentNames = [];
  };
  for (const rawLine of text.split("\n")) {
    if (/^\s/.test(rawLine)) {
      const version = /^\s+version\s+"([^"]+)"/.exec(rawLine)?.[1] ?? null;
      if (version !== null && currentNames.length > 0) {
        flush(version);
      }
      continue;
    }
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      if (currentNames.length > 0) flush(null);
      continue;
    }
    // Selector line(s): "name@spec", possibly quoted and comma-separated.
    const selectors = line.replace(/:$/, "").split(",");
    for (const selector of selectors) {
      const cleaned = selector.trim().replace(/^"|"$/g, "");
      const at = cleaned.lastIndexOf("@");
      if (at > 0) {
        const name = cleaned.slice(0, at);
        if (name) currentNames.push(name);
      }
    }
  }
  if (currentNames.length > 0) flush(null);
  return out;
}

/** Parse pnpm-lock.yaml package keys (`name@version:` or `/name@version:`). */
export function parsePnpmLock(text: string, source = "pnpm-lock.yaml"): DirectDep[] {
  const out: DirectDep[] = [];
  const re = /^\s*\/?((?:@[^/\s]+\/)?[^@/\s]+)@(\d[^:\s]*)\s*:\s*$/;
  for (const rawLine of text.split("\n")) {
    const m = re.exec(rawLine);
    if (!m?.[1] || !m[2]) continue;
    out.push({ ecosystem: "npm", name: m[1], version: m[2], scope: "prod", source });
  }
  return out;
}

// ---------------------------------------------------------------------------
// PyPI
// ---------------------------------------------------------------------------

/** Parse requirements.txt (`name==X.Y.Z` exact; other specs yield null version). */
export function parseRequirementsTxt(text: string, source = "requirements.txt"): DirectDep[] {
  const out: DirectDep[] = [];
  for (const rawLine of text.split("\n")) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;
    if (line.startsWith("-")) continue; // option lines (-r, -e, --hash, ...)
    // Strip environment markers and extras.
    const cleaned = (line.split(";")[0] ?? line).replace(/\[[^\]]*\]/g, "").trim();
    const m = /^([A-Za-z0-9._-]+)\s*(?:\[(?:[^\]]*)\])?\s*(?:==\s*([0-9][^,\s]*))?/.exec(cleaned);
    if (!m) continue;
    const name = m[1];
    const version = m[2] ?? null;
    if (name) out.push({ ecosystem: "pypi", name, version, scope: "prod", source });
  }
  return out;
}

/** Parse pyproject.toml [project].dependencies and [tool.poetry.dependencies]. */
export function parsePyprojectToml(text: string, source = "pyproject.toml"): DirectDep[] {
  const out: DirectDep[] = [];
  // [project] dependencies = ["name>=1.0", ...] (possibly multi-line)
  const projectDeps = /\[project\][^{]*?dependencies\s*=\s*\[([\s\S]*?)\]/m.exec(text);
  if (projectDeps?.[1]) {
    for (const entry of projectDeps[1].matchAll(/["']([^"']+)["']/g)) {
      const dep = parsePySpec(entry[1] ?? "");
      if (dep) out.push({ ecosystem: "pypi", ...dep, scope: "prod", source });
    }
  }
  // [tool.poetry.dependencies] name = "spec" or name = {version = "spec", ...}
  const poetrySection = /\[tool\.poetry\.dependencies\]([\s\S]*?)(?:\n\s*\n\s*\[|\n\s*\[|$)/.exec(text);
  if (poetrySection?.[1]) {
    for (const line of poetrySection[1].split("\n")) {
      const m = /^\s*([A-Za-z0-9._-]+)\s*=\s*(.+)$/.exec(line);
      if (!m?.[1]) continue;
      const name = m[1];
      if (name.toLowerCase() === "python") continue;
      const rawSpec = (m[2] ?? "").trim();
      let spec: string;
      if (/\{[\s\S]*\}/.test(rawSpec)) {
        // Table form: version = "spec"; git/url/path deps carry no version.
        const ver = /version\s*=\s*"([^"]+)"/.exec(rawSpec)?.[1];
        if (!ver) continue;
        spec = ver;
      } else {
        spec = rawSpec.replace(/^["']/, "").replace(/["']$/, "");
      }
      if (spec === "*") continue;
      out.push({ ecosystem: "pypi", name, version: exactVersion(spec), scope: "prod", source });
    }
  }
  return out;
}

function parsePySpec(spec: string): { name: string; version: string | null } | null {
  const m = /^([A-Za-z0-9._-]+)\s*(?:\[[^\]]*\])?\s*(?:==\s*([0-9][^\s,]*))?/.exec(spec.trim());
  if (!m || !m[1]) return null;
  return { name: m[1], version: m[2] ?? null };
}

/** Parse poetry.lock [[package]] blocks. */
export function parsePoetryLock(text: string, source = "poetry.lock"): DirectDep[] {
  const out: DirectDep[] = [];
  const blocks = text.split(/\[\[package\]\]/);
  for (const block of blocks.slice(1)) {
    const name = /^name\s*=\s*"([^"]+)"/m.exec(block)?.[1];
    const version = /^version\s*=\s*"([^"]+)"/m.exec(block)?.[1];
    if (name && version) {
      out.push({ ecosystem: "pypi", name, version, scope: "prod", source });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Maven / Gradle
// ---------------------------------------------------------------------------

/** Parse pom.xml <dependency> blocks (includes dependencyManagement entries). */
export function parsePomXml(text: string, source = "pom.xml"): DirectDep[] {
  const out: DirectDep[] = [];
  const blocks = text.match(/<dependency>[\s\S]*?<\/dependency>/g) ?? [];
  for (const block of blocks) {
    const groupId = /<groupId>\s*([^<\s]+)\s*<\/groupId>/.exec(block)?.[1];
    const artifactId = /<artifactId>\s*([^<\s]+)\s*<\/artifactId>/.exec(block)?.[1];
    const version = /<version>\s*([^<\s]+)\s*<\/version>/.exec(block)?.[1] ?? null;
    if (groupId && artifactId) {
      out.push({
        ecosystem: "maven",
        name: `${groupId}:${artifactId}`,
        version: version && !version.startsWith("$") ? version : null,
        scope: "prod",
        source,
      });
    }
  }
  return out;
}

const GRADLE_DEV_CONFIGS = /^(testImplementation|testRuntimeOnly|testCompileOnly|androidTestImplementation)$/;

/** Parse build.gradle / build.gradle.kts dependency declarations. */
export function parseGradleBuild(text: string, source = "build.gradle"): DirectDep[] {
  const out: DirectDep[] = [];
  const re = /(implementation|api|compileOnly|runtimeOnly|annotationProcessor|testImplementation|testRuntimeOnly|testCompileOnly)\s*\(?\s*['"]([A-Za-z0-9._-]+):([A-Za-z0-9._-]+):([^'"\s)]+)['"]/g;
  for (const m of text.matchAll(re)) {
    const config = m[1] ?? "";
    const group = m[2];
    const artifact = m[3];
    const version = m[4];
    if (!group || !artifact || !version) continue;
    out.push({
      ecosystem: "maven",
      name: `${group}:${artifact}`,
      version,
      scope: GRADLE_DEV_CONFIGS.test(config) ? "dev" : "prod",
      source,
    });
  }
  return out;
}

/** Parse a Gradle dependency lockfile (`group:artifact:version=configuration`). */
export function parseGradleLockfile(text: string, source = "gradle.lockfile"): DirectDep[] {
  const out: DirectDep[] = [];
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const m = /^([A-Za-z0-9._-]+:[A-Za-z0-9._-]+):([^=]+)=(.*)$/.exec(line);
    if (!m) continue;
    const group = m[1]?.split(":")[0];
    const artifact = m[1]?.split(":")[1];
    const version = m[2];
    const configurations = m[3] ?? "";
    if (!group || !artifact || !version) continue;
    if (configurations === "empty") continue;
    const dev = /test/i.test(configurations);
    out.push({ ecosystem: "maven", name: `${group}:${artifact}`, version, scope: dev ? "dev" : "prod", source });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Go modules
// ---------------------------------------------------------------------------

/** Parse go.mod: require directives plus the `go X.Y` toolchain version. */
export function parseGoMod(text: string, source = "go.mod"): GoModInfo {
  const deps: DirectDep[] = [];
  let goVersion: string | null = null;
  const goDirective = /^go\s+(\d+\.\d+(?:\.\d+)?)/m.exec(text);
  if (goDirective?.[1]) goVersion = goDirective[1];

  const requireBlock = /require\s*\(([\s\S]*?)\)/g;
  for (const block of text.matchAll(requireBlock)) {
    for (const line of (block[1] ?? "").split("\n")) {
      const m = /^\s*([^\s]+)\s+(v[0-9][^\s]*)(?:\s*\/\/\s*indirect)?/.exec(line.replace(/\/\/.*$/, ""));
      if (m?.[1] && m[2]) {
        deps.push({ ecosystem: "go", name: m[1], version: m[2].replace(/^v/, ""), scope: "prod", source });
      }
    }
  }
  const singleRequire = /^require\s+([^\s(]+)\s+(v[0-9][^\s]*)/gm;
  for (const m of text.matchAll(singleRequire)) {
    if (m[1] && m[2]) {
      deps.push({ ecosystem: "go", name: m[1], version: m[2].replace(/^v/, ""), scope: "prod", source });
    }
  }
  return { deps, goVersion };
}

/** Parse go.sum lines (`module version[/go.mod] h1:...`). */
export function parseGoSum(text: string, source = "go.sum"): DirectDep[] {
  const out: DirectDep[] = [];
  const seen = new Set<string>();
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;
    const m = /^([^\s]+)\s+(v[0-9][^\s]*?)(?:\/go\.mod)?\s+h1:/.exec(line);
    if (!m?.[1] || !m[2]) continue;
    const key = `${m[1]}@${m[2]}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ ecosystem: "go", name: m[1], version: m[2].replace(/^v/, ""), scope: "prod", source });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Merge
// ---------------------------------------------------------------------------

/**
 * Merge manifest and lockfile dependencies: lockfile versions win for the same
 * (ecosystem, name); manifest-only entries keep their spec-derived version.
 */
export function mergeDeps(manifest: DirectDep[], lockfile: DirectDep[]): DirectDep[] {
  const byKey = new Map<string, DirectDep>();
  for (const dep of manifest) {
    byKey.set(`${dep.ecosystem}\u0000${dep.name.toLowerCase()}`, dep);
  }
  for (const dep of lockfile) {
    const key = `${dep.ecosystem}\u0000${dep.name.toLowerCase()}`;
    const existing = byKey.get(key);
    if (existing) {
      byKey.set(key, { ...existing, version: dep.version ?? existing.version, source: `${existing.source}+${dep.source}` });
    } else {
      byKey.set(key, dep);
    }
  }
  return [...byKey.values()];
}