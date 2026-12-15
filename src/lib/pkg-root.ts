// SPDX-License-Identifier: Apache-2.0
// Locates the package root by walking up from this module until a
// package.json named "pqcgrade" is found. Works from both dist/ and
// dist-test/ layouts without hard-coded relative depths.

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

let cached: string | undefined;

export function packageRoot(): string {
  if (cached !== undefined) return cached;
  let dir = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 12; i += 1) {
    const manifest = join(dir, "package.json");
    if (existsSync(manifest)) {
      try {
        const pkg = JSON.parse(readFileSync(manifest, "utf8")) as { name?: string };
        if (pkg.name === "pqcgrade") {
          cached = dir;
          return dir;
        }
      } catch {
        // Not readable JSON; keep walking up.
      }
    }
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  throw new Error("packageRoot: could not locate the pqcgrade package root");
}

/** Absolute path to a file under the package's data/ directory. */
export function dataPath(...parts: string[]): string {
  return join(packageRoot(), "data", ...parts);
}

/** Absolute path to a file under the package root (e.g. schemas/). */
export function rootPath(...parts: string[]): string {
  return join(packageRoot(), ...parts);
}