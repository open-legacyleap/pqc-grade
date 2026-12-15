// SPDX-License-Identifier: Apache-2.0
// Builds lib/generated/samples.ts from the committed sealed envelopes
// under apps/site/samples/ (change pqcgrade-web-site, design D5). Build
// tooling: filesystem access and ajv validation are allowed here — the
// served graph never sees this module (site-boundary check).
//
// Every envelope is validated against apps/cli/schemas/result.schema.json
// before it is embedded; an invalid envelope fails the build.

import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Ajv } from "ajv";

import { buildManifestSource, slugFromFileName } from "./samples-lib.mjs";

const siteRoot = fileURLToPath(new URL("..", import.meta.url));
const repoRoot = join(siteRoot, "..", "..");
const samplesDir = join(siteRoot, "samples");
const schemaPath = join(repoRoot, "apps", "cli", "schemas", "result.schema.json");
const outPath = join(siteRoot, "lib", "generated", "samples.ts");

const fileNames = existsSafe(samplesDir)
  ? readdirSync(samplesDir).filter((name) => name.endsWith(".json")).sort()
  : [];

function existsSafe(dir) {
  try {
    readdirSync(dir);
    return true;
  } catch {
    return false;
  }
}

if (fileNames.length === 0) {
  console.error(
    `build-samples-manifest: no committed envelopes under apps/site/samples/ — seal one first (npm run seal -w site)`,
  );
  process.exit(1);
}

const schema = JSON.parse(readFileSync(schemaPath, "utf8"));
const ajv = new Ajv({ allErrors: true, strict: false });
const validate = ajv.compile(schema);

const entries = [];
for (const fileName of fileNames) {
  const raw = readFileSync(join(samplesDir, fileName), "utf8");
  let envelope;
  try {
    envelope = JSON.parse(raw);
  } catch (error) {
    console.error(`build-samples-manifest: ${fileName} is not valid JSON: ${error.message}`);
    process.exit(1);
  }
  if (!validate(envelope)) {
    console.error(`build-samples-manifest: ${fileName} does not validate against the result schema:`);
    for (const err of validate.errors ?? []) {
      console.error(`  ${err.instancePath || "/"} ${err.message}`);
    }
    process.exit(1);
  }
  entries.push({ slug: slugFromFileName(fileName), fileName, envelope });
}

// Deterministic order: sealed scan time descending, then slug. The site
// re-sorts at render time from the same keys; this keeps the generated
// file stable.
entries.sort((a, b) => {
  const byTime = Date.parse(b.envelope.scanTime) - Date.parse(a.envelope.scanTime);
  return byTime !== 0 ? byTime : a.slug.localeCompare(b.slug);
});

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, buildManifestSource(entries));
console.log(`build-samples-manifest: wrote ${entries.length} sealed entr(ies) to lib/generated/samples.ts`);
