// SPDX-License-Identifier: Apache-2.0
// Bundle budget (change pqcgrade-web-site, task 2.2): the first-load JS of
// the root route must stay within budget. Measures gzipped size of every
// chunk the exported index.html references.

import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const siteRoot = fileURLToPath(new URL("..", import.meta.url));
const outDir = join(siteRoot, "out");

// Budget: 200 KB gzipped first-load JS. Measured baseline after
// restyle-site-tailwind (previous design system removed, Tailwind v4 added)
// is ~176 KB, down from ~387 KB; 200 KB keeps ~14% headroom. Raise
// deliberately, with a reason, never silently.
const BUDGET_KB = 200;

if (!existsSync(join(outDir, "index.html"))) {
  console.error("check-bundle: out/index.html missing — run `npm run build` first");
  process.exit(1);
}

const html = readFileSync(join(outDir, "index.html"), "utf8");
const srcs = [...html.matchAll(/src="([^"]+\.js)"/g)].map((m) => m[1]);
if (srcs.length === 0) {
  console.error("check-bundle: no JS chunks referenced by index.html");
  process.exit(1);
}

let total = 0;
for (const src of srcs) {
  // Chunk URLs are basePath-prefixed; map back to the out/ directory.
  const rel = src.replace(/^\/[^/]*\//, "").replace(/^\.\.\//, "");
  const file = join(outDir, rel);
  if (!existsSync(file)) {
    console.error(`check-bundle: referenced chunk missing: ${src}`);
    process.exit(1);
  }
  total += gzipSync(readFileSync(file)).length;
}

const kb = total / 1024;
if (kb > BUDGET_KB) {
  console.error(
    `check-bundle: first-load JS is ${kb.toFixed(1)} KB gzipped, over the ${BUDGET_KB} KB budget`,
  );
  process.exit(1);
}
console.log(`check-bundle: first-load JS ${kb.toFixed(1)} KB gzipped (budget ${BUDGET_KB} KB)`);
