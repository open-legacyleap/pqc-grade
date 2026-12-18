// SPDX-License-Identifier: Apache-2.0
// Shared line-based extraction engine (design D2/D3; task 4.3).
//
// Reimplementation of the upstream scan behavior over the declarative rule
// data: comment skipping, MD5/SHA-1 security-context gating with one-hop
// wrapper context, suppression counting, hybrid credits (design D5), Python
// import binding, multi-emit TLS/SSH list rules and inventory rules.
//
// The list-expansion helpers (tlsGroupAlgorithms, tlsCipherKex, sshAlgorithms)
// and the context/wrapper heuristics are ported from the upstream reference;
// see THIRD_PARTY.md. Everything else is PQC Grade code over the rule data.

import type {
  AlgorithmFamily,
  Finding,
  HybridCredit,
  PathClass,
  SuppressedMatch,
  Use,
} from "../../types.js";
import {
  compileRulePattern,
  engineRegex,
  firstCapture,
  loadRules,
  resolveAlgorithm,
  resolveUse,
  rulesForSurface,
  type DetectionRule,
  type EngineConstants,
  type InventoryRule,
} from "../rules.js";
import { classifyPqc, pqcAlg, pqcParamSet, sshUse } from "../normalize.js";
import { sshAlgorithms, tlsCipherKex, tlsGroupAlgorithms } from "./lists.js";

// ---------------------------------------------------------------------------
// Algorithm family mapping
// ---------------------------------------------------------------------------

const FAMILY_BY_ALGORITHM: Record<string, AlgorithmFamily> = {
  RSA: "classical-asymmetric",
  ECDSA: "classical-asymmetric",
  ECDH: "classical-asymmetric",
  DH: "classical-asymmetric",
  DSA: "classical-asymmetric",
  Ed25519: "classical-asymmetric",
  Ed448: "classical-asymmetric",
  X25519: "classical-asymmetric",
  X448: "classical-asymmetric",
  EC: "classical-asymmetric",
  "P-256": "classical-asymmetric",
  "ML-KEM": "pqc-kem",
  HQC: "pqc-kem",
  "ML-DSA": "pqc-signature",
  "SLH-DSA": "pqc-signature",
  "LMS/XMSS": "pqc-signature",
  X25519MLKEM768: "hybrid",
  SecP256r1MLKEM768: "hybrid",
  SecP384r1MLKEM1024: "hybrid",
  "X-Wing": "hybrid",
  sntrup761x25519: "hybrid",
  MD5: "hash",
  "SHA-1": "hash",
  "SHA-256": "hash",
  "SHA-384": "hash",
  "SHA-512": "hash",
  "SHA-3": "hash",
  "AES-128": "block-cipher",
  "AES-192": "block-cipher",
  "AES-256": "block-cipher",
  "AES-ECB": "block-cipher",
  DES: "block-cipher",
  "3DES": "block-cipher",
  RC4: "stream-cipher",
  "ChaCha20-Poly1305": "other",
  HMAC: "mac",
  HKDF: "kdf",
  PBKDF2: "kdf",
  Argon2: "kdf",
  scrypt: "kdf",
  bcrypt: "kdf",
  IV: "other",
  primitive: "other",
  opaque: "other",
};

export function algorithmToFamily(algorithm: string): AlgorithmFamily {
  return FAMILY_BY_ALGORITHM[algorithm] ?? "other";
}

// ---------------------------------------------------------------------------
// Text extraction
// ---------------------------------------------------------------------------

export interface TextExtractionInput {
  /** Repository-relative path. */
  path: string;
  /** Path class of the file. */
  pathClass: PathClass;
  /** File surface: java, js, py, go, csharp, rust, tls-config, ssh-config, iac, config. */
  surface: string;
  /** File content (already capped by the walker). */
  text: string;
}

export interface TextExtractionOutput {
  findings: Finding[];
  suppressed: SuppressedMatch[];
  hybridCredits: HybridCredit[];
  /** True when a call-site rule fired in this file (agility input). */
  callSite: boolean;
  /** True when an algorithm identifier is read from configuration (agility input). */
  configSelected: boolean;
  /** First line where an algorithm identifier is read from configuration. */
  configSelectedLine: number | null;
}

const SOURCE_SURFACES = new Set(["java", "js", "py", "go", "csharp", "rust", "delphi"]);

function isCommentLine(line: string, surface: string, engine: EngineConstants): boolean {
  const t = line.trimStart();
  if (!t) return true;
  const prefixes = engine.commentPrefixes[surface] ?? engine.commentPrefixes.default ?? ["//", "/*", "*"];
  return prefixes.some((p) => t.startsWith(p));
}

function windowAround(lines: string[], i: number, engine: EngineConstants): string {
  const w = engine.limits.contextWindow;
  return lines.slice(Math.max(0, i - w), i + w + 1).join("\n");
}

function withoutName(text: string, name?: string): string {
  if (!name) return text;
  return text.replace(new RegExp(`(?<![\\w$])${name.replace(/[$]/g, "\\$")}(?![\\w$])`, "g"), " ");
}

/** Nearest enclosing declaration within the lookback window (and including) line `i`. */
function enclosingDecl(
  lines: string[],
  i: number,
  surface: string,
  engine: EngineConstants,
): { name: string; line: number } | null {
  const patterns = engine.declarations[surface];
  if (!patterns) return null;
  const notAName = new Set(engine.notAName);
  for (let k = i; k >= Math.max(0, i - engine.limits.enclosingDeclLookback); k--) {
    const l = lines[k];
    if (l === undefined) continue;
    if (l.length > engine.limits.lineMaxLength || isCommentLine(l, surface, engine)) continue;
    for (const source of patterns) {
      const m = new RegExp(source).exec(l);
      if (m && !notAName.has(m[1] ?? "")) return { name: m[1] ?? "", line: k };
    }
  }
  return null;
}

/** Judge a digest by the same-file calls of its enclosing wrapper (one hop). */
function wrapperContext(
  lines: string[],
  surface: string,
  engine: EngineConstants,
  wrapper: { name: string; line: number },
  digestLine: number,
  securityContext: RegExp,
  nonSecurityContext: RegExp,
): "security" | "suppressed" | "none" {
  const call = new RegExp(`(?<![\\w$])${wrapper.name.replace(/[$]/g, "\\$")}\\s*\\(`);
  let suppressed = false;
  for (let j = 0; j < lines.length; j++) {
    const l = lines[j];
    if (l === undefined) continue;
    if (j === wrapper.line || l.length > engine.limits.lineMaxLength) continue;
    if (isCommentLine(l, surface, engine) || !call.test(l)) continue;
    if (j === digestLine) continue;
    const w = windowAround(lines, j, engine);
    if (securityContext.test(w)) return "security";
    if (nonSecurityContext.test(withoutName(w, wrapper.name))) suppressed = true;
  }
  return suppressed ? "suppressed" : "none";
}

/**
 * Python import binding: a module that imports a weak digest by name gets
 * file-local bare-call rules with the same security-context gate.
 */
function importBoundRules(surface: string, text: string): DetectionRule[] {
  if (surface !== "py") return [];
  const data = loadRules();
  const md5Citation = data.rules.find((r) => r.id === "py-md5")?.citation;
  const sha1Citation = data.rules.find((r) => r.id === "py-sha1")?.citation;
  const out: DetectionRule[] = [];
  const add = (id: string, algorithm: string, name: string, bare: boolean): void => {
    const n = name.replace(/[^\w]/g, "");
    if (!n) return;
    out.push({
      id,
      surface: "py",
      kind: "call-site",
      severity: "red",
      weakness: "weak-digest-security-use",
      pattern: {
        source: bare ? `(?<![\\w.])${n}\\(` : `(?<![\\w.])${n}\\.new\\(`,
        flags: "",
      },
      algorithm: { literal: algorithm },
      context: "security",
      description: `${algorithm} digest imported by name`,
      citation: algorithm === "MD5" ? md5Citation ?? sha1Citation! : sha1Citation!,
    });
  };
  const fromHashlib = /^[ \t]*from\s+hashlib\s+import\s+([^\n#]+)/gm;
  for (let m = fromHashlib.exec(text); m; m = fromHashlib.exec(text)) {
    for (const part of (m[1] ?? "").replace(/[()]/g, "").split(",")) {
      const mm = /^\s*(md5|sha1)(?:\s+as\s+(\w+))?\s*$/.exec(part);
      if (mm) add(`py-import-${mm[1]}`, mm[1] === "md5" ? "MD5" : "SHA-1", mm[2] ?? mm[1] ?? "", true);
    }
  }
  const fromCrypto = /^[ \t]*from\s+Crypto\.Hash\s+import\s+([^\n#]+)/gm;
  for (let m = fromCrypto.exec(text); m; m = fromCrypto.exec(text)) {
    for (const part of (m[1] ?? "").replace(/[()]/g, "").split(",")) {
      const mm = /^\s*(MD5|SHA1?)\s+as\s+(\w+)\s*$/.exec(part);
      if (mm) add(`py-import-${(mm[1] ?? "").toLowerCase()}`, mm[1] === "MD5" ? "MD5" : "SHA-1", mm[2] ?? "", false);
    }
  }
  return out;
}

function keySizeFromAlgorithm(algorithm: string): number | undefined {
  const m = /^(?:RSA|AES)-(\d+)$/.exec(algorithm);
  return m?.[1] ? Number(m[1]) : undefined;
}

/** Extract findings from one text file. */
export function extractFromText(input: TextExtractionInput): TextExtractionOutput {
  const data = loadRules();
  const engine = data.engine;
  const { path, pathClass, surface, text } = input;
  const lines = text.split("\n");
  const isSource = SOURCE_SURFACES.has(surface);

  const rules = [...rulesForSurface(data, surface), ...importBoundRules(surface, text)];
  const inventoryRules: InventoryRule[] = isSource ? data.inventory : [];

  const findings: Finding[] = [];
  const suppressed: SuppressedMatch[] = [];
  const hybridCredits: HybridCredit[] = [];
  const dedup = new Set<string>();
  let callSite = false;
  let configSelectedLine: number | null = null;

  const securityContext = engineRegex(data, "securityContext");
  const nonSecurityContext = engineRegex(data, "nonSecurityContext");
  const hybridCode = engineRegex(data, "hybridCodeSource");
  const hybridGroup = engineRegex(data, "hybridGroup");
  const rsaNear = engineRegex(data, "rsaNear");
  const configSelectedRe = engineRegex(data, "configSelected");
  const hybridKexComponents = new Set(engine.hybridKexComponents);
  const hybridLineExempt = new Set(engine.hybridLineExempt);
  const hybridGroupCitation = data.rules.find((r) => r.id === "tls-pqc")?.citation;
  if (!hybridGroupCitation) throw new Error("rule data: tls-pqc rule (hybrid group citation) missing");

  // File-level hybrid flag (design D5/D7): a source file naming a recognised
  // hybrid construction credits the classical key-exchange component inside it.
  const hybridFile =
    isSource &&
    lines.some(
      (l) => l.length <= engine.limits.lineMaxLength && !isCommentLine(l, surface, engine) && hybridCode.test(l),
    );
  const hybridFileToken = hybridFile
    ? (lines.find(
        (l) => l.length <= engine.limits.lineMaxLength && !isCommentLine(l, surface, engine) && hybridCode.test(l),
      ) ?? "")
    : "";

  const pathClassRef = { value: pathClass, basis: "estimated" as const };

  // Record a hybrid-line exemption as an estimated credit (design D5/D8).
  const recordHybridCredit = (
    classicalComponent: string,
    lineNo: number,
    hybridToken: string,
  ): void => {
    hybridCredits.push({
      id: `hybrid-line|${path}|${lineNo}|${classicalComponent}`,
      file: path,
      line: lineNo,
      hybrid: hybridToken,
      classicalComponent,
      surface,
      inNonTransportConfig: surface !== "tls-config" && surface !== "ssh-config",
      basis: "estimated",
      reason: `line names the hybrid construction ${hybridToken}; the classical ${classicalComponent} component is credited, not counted`,
    });
  };

  const push = (finding: Finding): void => {
    const dedupKey = `${finding.file}\u0000${finding.line}\u0000${finding.severity ?? ""}\u0000${finding.weakness ?? ""}\u0000${finding.algorithm}\u0000${finding.kind}`;
    if (dedup.has(dedupKey)) return;
    dedup.add(dedupKey);
    findings.push(finding);
  };

  const emit = (
    rule: DetectionRule,
    m: RegExpExecArray,
    algorithm: string,
    line: number,
    overrides?: Partial<Finding>,
  ): void => {
    if (!algorithm) return;
    const isQuantum = rule.severity === "quantum";
    const isPqc = rule.severity === "pqc";
    const token = isPqc ? m[0].trim() : undefined;
    const paramSet = isPqc ? pqcParamSet(token ?? "") ?? undefined : undefined;
    const finding: Finding = {
      id: `${rule.id}|${path}|${line}|${algorithm}`,
      rule: rule.id,
      kind: rule.kind as Finding["kind"],
      algorithm,
      ...(paramSet ? { paramSet } : {}),
      ...(token ? { token } : {}),
      ...(isPqc ? { stdClass: classifyPqc(token ?? "") } : {}),
      use: isQuantum ? resolveUse(rule.use, m) : ("unclassified" as Use),
      family: algorithmToFamily(algorithm),
      file: path,
      line,
      pathClass: pathClassRef,
      basis: "estimated",
      ...(rule.severity === "red" || rule.severity === "yellow" || rule.severity === "info"
        ? { severity: rule.severity }
        : {}),
      ...(rule.weakness ? { weakness: rule.weakness } : {}),
      ...(keySizeFromAlgorithm(algorithm) ? { keySizeBits: keySizeFromAlgorithm(algorithm) } : {}),
      citation: rule.citation,
      ...overrides,
    };

    // File-level hybrid exemption (design D5): classical key-exchange call
    // sites in a hybrid file are credited, not counted.
    if (
      hybridFile &&
      isQuantum &&
      hybridKexComponents.has(algorithm) &&
      (rule.kind === "call-site" || rule.kind === "import")
    ) {
      const credit: HybridCredit = {
        id: `hybrid-file|${path}|${finding.line}|${algorithm}`,
        file: path,
        line: finding.line,
        hybrid: pqcAlg(hybridFileToken),
        classicalComponent: algorithm,
        exemptedFindingId: finding.id,
        surface,
        inNonTransportConfig: true,
        basis: "estimated",
        reason: `file names the hybrid construction ${pqcAlg(hybridFileToken)}; the classical ${algorithm} key-exchange component is credited, not counted`,
      };
      hybridCredits.push(credit);
      push({ ...finding, kind: "hybrid-component", family: "hybrid", stdClass: undefined });
      return;
    }
    push(finding);
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line === undefined || line.length > engine.limits.lineMaxLength) continue;
    if (isCommentLine(line, surface, engine)) continue;
    const lineNo = i + 1;

    if (isSource && configSelectedLine === null && configSelectedRe.test(line)) {
      configSelectedLine = lineNo;
    }

    // Line-level hybrid handling (design D8): a line listing a hybrid or PQC
    // group records adoption; exempt rules do not fire on that line.
    const hybridLineMatch = hybridGroup.exec(line);
    if (hybridLineMatch && surface !== "tls-config" && surface !== "ssh-config") {
      const re = isSource ? hybridCode : hybridGroup;
      const tokens = new Map<string, string>();
      for (const m of line.matchAll(new RegExp(re.source, "gi"))) {
        const a = pqcAlg(m[0]);
        if (!tokens.has(a)) tokens.set(a, m[0]);
      }
      for (const [algorithm, token] of tokens) {
        emit(
          {
            id: "hybrid-group-line",
            surface,
            kind: "pqc-use",
            severity: "pqc",
            pattern: { source: "", flags: "" },
            algorithm: { literal: algorithm },
            description: "hybrid / PQC group listed on a line",
            citation: hybridGroupCitation,
          },
          [token] as unknown as RegExpExecArray,
          algorithm,
          lineNo,
        );
      }
    }

    // Inventory-only rules (source files): feed the inventory and CBOM only.
    for (const inv of inventoryRules) {
      const m = compileRulePattern(inv.pattern).exec(line);
      if (!m) continue;
      push({
        id: `${inv.id}|${path}|${lineNo}|${inv.algorithm}`,
        rule: inv.id,
        kind: "inventory",
        algorithm: inv.algorithm,
        ...(inv.key_bits ? { keySizeBits: inv.key_bits } : {}),
        use: "unclassified",
        family: algorithmToFamily(inv.algorithm),
        file: path,
        line: lineNo,
        pathClass: pathClassRef,
        basis: "estimated",
        severity: "info",
        citation: inv.citation,
      });
    }

    for (const rule of rules) {
      const m = compileRulePattern(rule.pattern).exec(line);
      if (!m) continue;

      if (rule.kind === "call-site" && isSource) callSite = true;
      if (rule.severity === "info") continue; // info rules are handled above via inventory; rule-level info is call tracking only

      // Multi-emit rules expand a list into one finding per algorithm.
      if (rule.multi === "tls-groups") {
        const list = m[1] ?? "";
        const algorithms = tlsGroupAlgorithms(list);
        const hybridMatch = hybridGroup.exec(list);
        if (hybridMatch) {
          // The line lists a hybrid group: classical groups are exempted (D8)
          // and each exemption is recorded as an estimated credit (D5).
          const token = pqcAlg(hybridMatch[0] ?? "");
          for (const a of algorithms) recordHybridCredit(a, lineNo, token);
          continue;
        }
        for (const a of algorithms) emit(rule, m, a, lineNo);
        continue;
      }
      if (rule.multi === "tls-ciphers-kex") {
        for (const a of tlsCipherKex(m[1] ?? "")) emit(rule, m, a, lineNo);
        continue;
      }
      if (rule.multi === "weak-ciphers") {
        // A cipher/MAC directive line: report every distinct weak token on the
        // line, not just the first (the directive value ends at a comment).
        if (!rule.tokenPattern) continue;
        const flags = rule.tokenPattern.flags.includes("g")
          ? rule.tokenPattern.flags
          : `${rule.tokenPattern.flags}g`;
        const tokenRe = new RegExp(rule.tokenPattern.source, flags);
        const value = (line.split("#")[0] ?? line).toLowerCase();
        const seenWeak = new Set<string>();
        for (const tm of value.matchAll(tokenRe)) {
          const alg = resolveAlgorithm(rule.algorithm, tm);
          if (alg && !seenWeak.has(alg)) {
            seenWeak.add(alg);
            emit(rule, tm, alg, lineNo);
          }
        }
        continue;
      }
      if (rule.multi === "ssh-algorithms") {
        const directive = (m[1] ?? "").toLowerCase();
        const list = m[2] ?? "";
        const hybrid = /mlkem|sntrup/i.test(list);
        const algorithms = sshAlgorithms(list);
        if (directive === "kexalgorithms" && hybrid) {
          // A KexAlgorithms line carrying a hybrid method credits its key
          // exchange; each exempted classical method is recorded (D5).
          const hybridMatch = hybridGroup.exec(list);
          const token = pqcAlg(hybridMatch?.[0] ?? "");
          for (const a of algorithms) recordHybridCredit(a, lineNo, token);
          continue;
        }
        for (const a of algorithms) emit(rule, m, a, lineNo, { use: sshUse(directive) });
        continue;
      }

      // Rules exempted by a hybrid group on this line (D8): record the
      // exemption, do not fire.
      if (hybridLineMatch && hybridLineExempt.has(rule.id)) {
        const alg = resolveAlgorithm(rule.algorithm, m);
        if (alg) recordHybridCredit(alg, lineNo, pqcAlg(hybridLineMatch[0] ?? ""));
        continue;
      }

      const window = windowAround(lines, i, engine);

      if (rule.context === "security") {
        // Suppression is judged on the digest's use, not the wrapper's name.
        const enclosing = enclosingDecl(lines, i, surface, engine);
        if (nonSecurityContext.test(withoutName(window, enclosing?.name))) {
          suppressed.push({
            rule: rule.id,
            file: path,
            line: lineNo,
            reason: "non-security context (e.g. cache key, checksum, fingerprint)",
            source: "context",
          });
          continue;
        }
        // SHA-1 as the RSA-OAEP hash/MGF is not a collision-dependent use.
        const ruleAlgorithm = "literal" in rule.algorithm ? rule.algorithm.literal : "";
        if (rule.weakness === "weak-digest-security-use" && /SHA-?1/i.test(ruleAlgorithm) && /OAEP/i.test(line)) {
          suppressed.push({
            rule: rule.id,
            file: path,
            line: lineNo,
            reason: "SHA-1 as the RSA-OAEP hash (mandated by RFC 7518 RSA-OAEP)",
            source: "context",
          });
          continue;
        }
        if (!securityContext.test(window)) {
          if (!enclosing) continue;
          const verdict = wrapperContext(
            lines,
            surface,
            engine,
            enclosing,
            i,
            securityContext,
            nonSecurityContext,
          );
          if (verdict === "suppressed") {
            suppressed.push({
              rule: rule.id,
              file: path,
              line: lineNo,
              reason: "wrapper used only for non-security purposes",
              source: "context",
            });
          }
          if (verdict !== "security") continue;
        }
      }

      if (rule.id === "java-short-rsa" && !rsaNear.test(window)) continue;

      const algorithm = resolveAlgorithm(rule.algorithm, m);
      emit(rule, m, algorithm, lineNo);
    }
  }

  // TLS file-level hybrid credit: a TLS config declaring a hybrid/PQC group
  // credits its key-exchange path; its classical TLS findings are not counted.
  if (surface === "tls-config") {
    const hybridFindings = findings.filter((f) => f.kind === "pqc-use");
    if (hybridFindings.length > 0) {
      const hybridToken = hybridFindings[0]?.algorithm ?? "";
      const keep: Finding[] = [];
      for (const f of findings) {
        if (f.kind === "tls-config" && f.family === "classical-asymmetric") {
          hybridCredits.push({
            id: `hybrid-tls|${path}|${f.line}|${f.algorithm}`,
            file: path,
            line: f.line,
            hybrid: hybridToken,
            classicalComponent: f.algorithm,
            exemptedFindingId: f.id,
            surface,
            inNonTransportConfig: false,
            basis: "estimated",
            reason: `TLS config declares hybrid group ${hybridToken}; the classical ${f.algorithm} group is credited, not counted`,
          });
          continue;
        }
        keep.push(f);
      }
      findings.length = 0;
      findings.push(...keep);
    }
  }

  return {
    findings,
    suppressed,
    hybridCredits,
    callSite,
    configSelected: configSelectedLine !== null,
    configSelectedLine,
  };
}