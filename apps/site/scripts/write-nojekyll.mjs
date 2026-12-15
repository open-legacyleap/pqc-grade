// SPDX-License-Identifier: Apache-2.0
// Writes .nojekyll into the export so GitHub Pages does not drop _next/
// (change pqcgrade-web-site, task 4.2).

import { writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const siteRoot = fileURLToPath(new URL("..", import.meta.url));
const outDir = join(siteRoot, "out");

if (!existsSync(outDir)) {
  console.error("write-nojekyll: out/ is missing — run `npm run build` first");
  process.exit(1);
}

writeFileSync(join(outDir, ".nojekyll"), "");
console.log("write-nojekyll: wrote out/.nojekyll");
