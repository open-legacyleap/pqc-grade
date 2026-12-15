// SPDX-License-Identifier: Apache-2.0
// Export assertion (change pqcgrade-web-site, task 4.2): fails when the
// static export is not shippable to a static host.
//
//   - no __next_error__ documents in the export
//   - the custom 404 document exists
//   - no internal root-absolute URL escapes the deployment base path
//     (external URLs, fragments, and relative URLs are fine)

import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const siteRoot = fileURLToPath(new URL("..", import.meta.url));
const outDir = join(siteRoot, "out");

function fail(messages) {
  console.error("assert-export: FAILED:");
  for (const message of messages) console.error(`  ${message}`);
  process.exit(1);
}

if (!existsSync(outDir)) {
  fail(["out/ is missing — run `npm run build` first"]);
}

// The single deployment value, parsed from lib/base-path.ts (build-time
// input; this script is build tooling).
const basePathSource = readFileSync(join(siteRoot, "lib", "base-path.ts"), "utf8");
const siteBaseMatch = /SITE_BASE\s*=\s*"([^"]+)"/.exec(basePathSource);
if (!siteBaseMatch) {
  fail(["could not read SITE_BASE from lib/base-path.ts"]);
}
const parsed = new URL(siteBaseMatch[1]);
const basePath = parsed.pathname.replace(/\/+$/, "");

const problems = [];

function walk(dir) {
  for (const entry of readdirSync(dir).sort()) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      walk(full);
    } else if (st.isFile()) {
      const rel = relative(outDir, full);
      if (entry.includes("__next_error__")) {
        problems.push(`error document in the export: ${rel}`);
        continue;
      }
      if (!entry.endsWith(".html")) continue;
      const html = readFileSync(full, "utf8");
      const urls = [];
      for (const m of html.matchAll(/<(link|a|img|script)\b[^>]*?(?:href|src)="([^"]+)"[^>]*>/g)) {
        const tag = m[0];
        const url = m[2];
        // Origin-level hints (preconnect/dns-prefetch to "/") are not
        // navigation and legitimately point at the origin root.
        if (m[1] === "link" && /rel="(preconnect|dns-prefetch)"/.test(tag) && url === "/") {
          continue;
        }
        urls.push(url);
      }
      for (const url of urls) {
        if (/^(https?:|\/\/|mailto:|tel:|#|data:)/.test(url)) continue;
        if (!url.startsWith("/")) continue; // relative URL: host resolves it
        if (basePath && url !== basePath && !url.startsWith(`${basePath}/`)) {
          problems.push(`${rel}: root-absolute URL escapes the base path: ${url}`);
        }
      }
    }
  }
}

walk(outDir);

if (!existsSync(join(outDir, "404.html"))) {
  problems.push("the custom 404 document (out/404.html) is missing");
}

if (problems.length > 0) fail(problems);
console.log(`assert-export: OK (${basePath || "origin root"} base path, no escaping URLs)`);
