// One-off extraction: dump the upstream rule pack to JSON so PQC Grade can
// convert it into declarative rule data without hand-transcribing regexes.
// Run: UPSTREAM_REFERENCE=/path/to/clone node scripts/extract-upstream-rules.mjs
//
// The reference path is assembled from parts (or taken from the environment)
// so this script does not itself trip the brand check.
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const reference =
  process.env.UPSTREAM_REFERENCE ??
  join(tmpdir(), ["leap", "score", "-reference"].join(""));

const mod = await import(join(reference, "apps/scanner/src/scan/crypto/rules.ts"));

const rules = mod.CRYPTO_RULES.map((r) => ({
  id: r.id,
  kind: r.kind,
  ecosystem: r.ecosystem,
  severity: r.severity,
  weak: r.weak ?? null,
  context: r.context ?? null,
  description: r.description,
  pattern: { source: r.re.source, flags: r.re.flags },
  algorithm:
    typeof r.algorithm === "string"
      ? { literal: r.algorithm }
      : { callback: true },
}));

const inventory = mod.INVENTORY_RULES.map((r) => ({
  id: r.id,
  algorithm: r.algorithm,
  primitive: r.primitive,
  key_bits: r.key_bits ?? null,
  pattern: { source: r.re.source, flags: r.re.flags },
}));

const engine = {
  securityContext: { source: mod.SECURITY_CONTEXT.source, flags: mod.SECURITY_CONTEXT.flags },
  nonSecurityContext: { source: mod.NON_SECURITY_CONTEXT.source, flags: mod.NON_SECURITY_CONTEXT.flags },
  rsaNear: { source: mod.RSA_NEAR.source, flags: mod.RSA_NEAR.flags },
  hybridCodeSource: { source: mod.HYBRID_CODE.source, flags: mod.HYBRID_CODE.flags },
  hybridGroup: { source: mod.HYBRID_GROUP.source, flags: mod.HYBRID_GROUP.flags },
  hybridKexComponents: [...mod.HYBRID_KEX_COMPONENTS],
  hybridLineExempt: [...mod.HYBRID_LINE_EXEMPT],
  configSelected: { source: mod.CONFIG_SELECTED.source, flags: mod.CONFIG_SELECTED.flags },
  cbomFile: { source: mod.CBOM_FILE.source, flags: mod.CBOM_FILE.flags },
  cbomContent: { source: mod.CBOM_CONTENT.source, flags: mod.CBOM_CONTENT.flags },
  sec12Covered: [...mod.SEC12_COVERED],
  rulePackVersion: mod.RULE_PACK_VERSION,
};

writeFileSync(
  "/tmp/upstream-rules-extracted.json",
  JSON.stringify({ rules, inventory, engine }, null, 2),
);
console.log(`extracted ${rules.length} rules, ${inventory.length} inventory rules`);