// SPDX-License-Identifier: Apache-2.0
// Core data model for PQC Grade (design D2, D11).
//
// Every stage of the pipeline takes plain data and returns plain data.
// Findings carry their basis (measured vs estimated), path class and
// standards citation; coverage and honesty fields are part of the result
// model so renderers cannot omit them.

/** Evaluation profile. `nist` is the default; `cnsa2` adds Category 5 checks. */
export type Profile = "nist" | "cnsa2";

/** Whether a fact was parsed from structure (measured) or pattern-matched (estimated). */
export type Basis = "measured" | "estimated";

/**
 * Path class of a finding. Test, fixture, vendored and example findings are
 * discounted: they are reported but never drive a verdict worse than the best
 * non-discounted outcome. The class itself is always a naming heuristic, so
 * its basis is estimated.
 */
export type PathClass = "core" | "non-core" | "test" | "fixture" | "vendored" | "example";

/** Canonical ordering used for deterministic sorting and report grouping. */
export const PATH_CLASSES: readonly PathClass[] = [
  "core",
  "non-core",
  "test",
  "fixture",
  "vendored",
  "example",
] as const;

/** Discounted path classes never drive the verdict on their own. */
export const DISCOUNTED_PATH_CLASSES: readonly PathClass[] = ["test", "fixture", "vendored", "example"] as const;

/** How a counted crypto primitive is used. */
export type Use = "key-exchange" | "signature" | "unclassified";

/** Severity of a strength finding. `info` marks inventory/agility-only
 * detections that never enter a grade, status or suppression count. Absent
 * for quantum-vulnerable and PQC findings (their family carries the routing). */
export type Severity = "red" | "yellow" | "info";

/** Detection kind of a finding: what was detected, not merely where. */
export type FindingKind =
  | "call-site"
  | "import"
  | "jwt-alg"
  | "tls-config"
  | "ssh-config"
  | "iac-key-spec"
  | "key-material"
  | "pqc-use"
  | "hybrid-component"
  | "inventory"
  | "library"
  | "config-algorithm"
  | "cbom-presence";

/** Algorithm family, used for grading and inventory grouping. */
export type AlgorithmFamily =
  | "classical-asymmetric"
  | "pqc-kem"
  | "pqc-signature"
  | "hybrid"
  | "hash"
  | "block-cipher"
  | "stream-cipher"
  | "mac"
  | "kdf"
  | "other";

/** Classical asymmetric algorithms counted for exposure. */
export const QUANTUM_VULNERABLE_ALGORITHMS: readonly string[] = [
  "RSA",
  "ECDSA",
  "ECDH",
  "DH",
  "DSA",
  "Ed25519",
  "X25519",
  "Ed448",
  "X448",
  "EC",
] as const;

/** Weakness kinds that produce Red or Yellow strength findings (strength). */
export type WeaknessKind =
  | "weak-digest-security-use" // MD5 / SHA-1 in a security context
  | "legacy-cipher" // DES, 3DES, RC4
  | "ecb-mode"
  | "short-rsa" // RSA below 2048 bits
  | "static-iv"
  | "aes-128" // Yellow under cnsa2 only
  | "sha256-in-signature" // Yellow under cnsa2 only
  | "sha256-in-kdf" // Yellow under cnsa2 only
  | "p-256"; // Yellow under cnsa2 only

/** Standards citation carried by every status row, strength rule and detection rule. */
export interface Citation {
  /** Document name, e.g. "NIST IR 8547". */
  document: string;
  /** Section or table, e.g. "Table 2". */
  section: string;
  /** Pinned edition of the document, e.g. "Initial Public Draft". */
  edition: string;
  /** Retrieval date (ISO 8601, YYYY-MM-DD). */
  retrieved: string;
  /** Optional canonical URL of the source. */
  url?: string;
}

/** Path class with its basis; the classification is always estimated. */
export interface PathClassRef {
  value: PathClass;
  /** Path classification is a naming heuristic and is always estimated. */
  basis: "estimated";
}

/** A single detected cryptographic usage or weakness. */
export interface Finding {
  /** Stable fingerprint: rule, file, line, algorithm, param set. */
  id: string;
  /** Rule id from the declarative rule data. */
  rule: string;
  /** Surface the finding was detected on. */
  kind: FindingKind;
  /** Canonical algorithm name, e.g. "RSA", "ML-KEM-768". */
  algorithm: string;
  /** Parameter set visible in source; never guessed, omitted when not visible. */
  paramSet?: string;
  /** The matched token for PQC/hybrid findings (never a secret; an algorithm identifier). */
  token?: string;
  /** Standardization class of a PQC use: FIPS-approved family or non-standard. */
  stdClass?: "fips" | "non-standard";
  /** Key size in bits when known and visible, e.g. 2048. */
  keySizeBits?: number;
  /** Role of the primitive. */
  use: Use;
  /** Algorithm family for grading and inventory grouping. */
  family: AlgorithmFamily;
  /** Repository-relative file path. */
  file: string;
  /** 1-based line number. */
  line: number;
  /** Path class; always estimated. */
  pathClass: PathClassRef;
  /** Measured (parsed structure) or estimated (pattern match). */
  basis: Basis;
  /** Strength severity; absent when the finding is not a strength finding. */
  severity?: Severity;
  /** Weakness kind when severity is present. */
  weakness?: WeaknessKind;
  /** Standards citation for the rule or status that produced this finding. */
  citation: Citation;
  /** True when the finding is exempted by a hybrid credit in the same file. */
  hybridExempted?: boolean;
  /** Id of the hybrid credit that exempts this finding, when exempted. */
  hybridCreditId?: string;
}

/** A recorded hybrid exemption (design D5): an estimated credit, listed in reports. */
export interface HybridCredit {
  id: string;
  file: string;
  line: number;
  /** Recognised hybrid construction, e.g. "X25519MLKEM768". */
  hybrid: string;
  /** The classical key-exchange component that is not counted. */
  classicalComponent: string;
  /** Finding id that would otherwise have been counted, when one exists. */
  exemptedFindingId?: string;
  /** File surface the exemption applies on (java, js, …, tls-config, …). */
  surface: string;
  /** True outside TLS/SSH config surfaces; quantum-safe requires none of these in source files. */
  inNonTransportConfig: boolean;
  basis: "estimated";
  reason: string;
}

/** A suppressed match: counted, listed with reason, never silently dropped. */
export interface SuppressedMatch {
  rule: string;
  file: string;
  line: number;
  /** Mandatory reason, from the suppressions file or the context gate. */
  reason: string;
  /** "context" for automatic gating (e.g. MD5 used as a cache key). */
  source: "context" | "suppressions-file";
}

/** Coverage accounting (design D11); part of the result model, not render-time prose. */
export interface Coverage {
  /** Candidate files considered by the walk. */
  filesTotal: number;
  /** Files actually scanned. */
  filesScanned: number;
  /** Skipped files grouped by reason. */
  skipped: { reason: SkipReason; count: number }[];
  /** True when the walk hit a budget or size cap before all candidates were read. */
  scopeLimited: boolean;
  /** Candidates unread when scope-limited. */
  unreadCandidates: number;
  /** Every source language detected by extension (enabled or not), outside vendored paths. */
  detectedLanguages: { language: string; fileCount: number }[];
  /** Languages detected by extension but not covered by rules. */
  uncoveredLanguages: { language: string; fileCount: number }[];
  /** Surfaces not examined; always present, never result-dependent. */
  notExamined: string[];
}

/** Reasons a file was skipped by the walk. */
export type SkipReason =
  | "symlink-outside-root"
  | "size-cap"
  | "binary"
  | "budget"
  | "read-error"
  | "ignore-rule";

/** Surfaces that are never examined in v1 (crypto-inventory-scan spec). */
export const NOT_EXAMINED_SURFACES: readonly string[] = [
  "runtime TLS negotiation",
  "HSM- or CDN-terminated crypto",
  "compiled binaries",
  "transitive dependency code",
  "database and message-queue stored data",
  "browser and client-side crypto",
  "container and cloud provider configuration",
] as const;

/** One entry of the per-algorithm inventory (pqc-readiness-verdict spec).
 * Classical and symmetric algorithms get one entry; PQC algorithms get one
 * entry per visible parameter set. */
export interface InventoryEntry {
  /** Canonical algorithm name. */
  algorithm: string;
  family: AlgorithmFamily;
  /** Visible parameter set for PQC entries; omitted when none is visible. */
  paramSet?: string;
  /** Counts by use. */
  countsByUse: Record<Use, number>;
  /** Counts by path class. */
  countsByPathClass: Record<PathClass, number>;
  /** Standard class, e.g. "FIPS 203", when the algorithm belongs to a standard. */
  standardClass?: string;
  /** Status under the selected profile, with its citation. */
  status?: {
    status: string;
    citation: Citation;
  };
  /** Set when no status row exists for this algorithm under the profile. */
  statusNote?: string;
  /** True when the algorithm is counted for exposure. */
  quantumVulnerable: boolean;
}

/** PQC path of a detected crypto library, from the vendored snapshot. */
export type PqcPath = "ready" | "upgrade-required" | "none" | "unknown";

/** A detected crypto library and its resolved PQC path. */
export interface LibraryEntry {
  ecosystem: "npm" | "pypi" | "maven" | "go";
  /** Package name as it appears in the manifest or lockfile. */
  name: string;
  /** Resolved version when known; never guessed. */
  version?: string;
  /** Whether the library is recognised as a crypto library. */
  crypto: boolean;
  /** Library packages vs toolchain runtimes (node, go-stdlib). */
  kind: "library" | "runtime";
  /** PQC path from the snapshot; unknown when absent or unresolved. */
  pqcPath: PqcPath;
  /** Snapshot minimum version when an entry exists. */
  snapshotMinVersion?: string;
  /** Source URL of the snapshot entry. */
  snapshotSourceUrl?: string;
}

/** Agility inputs (agility). */
export interface AgilityAssessment {
  /** Files that call crypto primitives directly. */
  callSiteFiles: number;
  /** Of those, files in core path classes. */
  coreCallSiteFiles: number;
  /** True when algorithm identifiers are read from configuration. */
  configSelectedAlgorithms: boolean;
  /** Evidence for config-selected algorithms. */
  configEvidence: { file: string; line: number }[];
  /** PQC path per detected crypto library. */
  libraryPaths: { name: string; pqcPath: PqcPath }[];
  /** True when a third-party CBOM is present. */
  cbomPresent: boolean;
  /** CBOM files found, including self-produced ones that are excluded. */
  cbomFiles: { file: string; excluded: boolean }[];
}

/** Grades per indicator; null when the grade could not be computed. */
export interface Grades {
  /** Exposure grade 0-3, or null when unavailable. */
  exposure: number | null;
  /** Strength summary; red/yellow counts plus a grade under cnsa2. */
  strength: {
    red: number;
    yellow: number;
    /** Strength grade under the selected profile; null under nist (reported, not graded). */
    grade: number | null;
  };
  /** Agility grade 0-3, or null when unavailable. */
  agility: number | null;
}

/** Verdict values; the first four are ranked, the last two are unranked. */
export type VerdictValue =
  | "quantum-safe"
  | "in-transition"
  | "migration-owed"
  | "not-started"
  | "no-crypto-in-source"
  | "insufficient-data";

/** Ranked verdict order, best first. */
export const RANKED_VERDICTS: readonly VerdictValue[] = [
  "quantum-safe",
  "in-transition",
  "migration-owed",
  "not-started",
] as const;

/** The readiness verdict with its honesty fields. */
export interface VerdictResult {
  verdict: VerdictValue;
  /** True for the four ranked verdicts; unranked verdicts cannot be gated against. */
  ranked: boolean;
  /** Reason when quantum-safe is withheld, e.g. "coverage-gap", "non-standard-pqc". */
  reason?: string;
  /** Confidence ceiling: low or medium only, never high. */
  confidence: "low" | "medium";
  /** Estimated unless derived solely from measured facts. */
  basis: Basis;
}

/** Optional estimated score (design D4). */
export interface Score {
  /** 0-100, rounded half up. */
  value: number;
  /** True when the exposure-zero cap applied. */
  capped: boolean;
  /** The uncapped weighted mean. */
  uncapped: number;
  /** Cap constant and reason when capped. */
  cap?: { constant: number; reason: string };
  /** Equal weights per grade, stated as a convention. */
  weights: Record<string, number>;
  /** Always estimated. */
  basis: "estimated";
}

/** Pinned editions of the sources the standards data relies on. */
export interface EditionPin {
  /** Source id, e.g. "fips-203". */
  id: string;
  title: string;
  /** Pinned edition string. */
  edition: string;
  /** "unverified" blocks release (crypto-standards-data spec). */
  verification: "verified" | "unverified";
  /** Retrieval date (ISO 8601). */
  retrieved: string;
  /** URL of the document relied on; a bare host is not acceptable. */
  url: string;
  /** Free-form verification note. */
  note?: string;
}

/** A row of the per-profile algorithm status table (data/standards/status-*.json). */
export interface StatusRow {
  algorithm: string;
  family: AlgorithmFamily;
  quantumVulnerable: boolean;
  standardClass?: string;
  status: string;
  citation: Citation;
}

/** A strength rule (data/standards/strength-rules.json). */
export interface StrengthRule {
  id: string;
  weakness: WeaknessKind;
  severity: Severity;
  /** Algorithm names the rule applies to; "*" means any algorithm. */
  algorithms: string[];
  /** Profiles under which the rule raises a finding. */
  profiles: Profile[];
  note?: string;
  citation: Citation;
}

/** Scoring conventions (data/standards/scoring.json). */
export interface ScoringData {
  highReadinessThreshold: number;
  highReadinessRationale: string;
  scoreCapWhenExposureZero: {
    constant: number;
    rationale: string;
  };
  weights: Record<string, number>;
  weightsNote: string;
}

/** Standards data version and provenance, stated in every report. */
export interface StandardsMeta {
  /** Data version, e.g. "2026-12-15". */
  version: string;
  /** Pinned editions per source. */
  editions: EditionPin[];
  /** Library snapshot version and data date. */
  snapshot: {
    version: string;
    date: string;
    /** True when older than 180 days at scan time. */
    stale: boolean;
  };
}

/** The complete scan result; the single source for every renderer. */
export interface ScanResult {
  tool: { name: "pqcgrade"; version: string };
  /** ISO 8601 scan time; injectable for deterministic tests. */
  scanTime: string;
  /** Scan target as given on the command line. */
  target: string;
  profile: Profile;
  standards: StandardsMeta;
  coverage: Coverage;
  /** Deterministically ordered findings. */
  findings: Finding[];
  suppressed: { total: number; matches: SuppressedMatch[] };
  hybridCredits: HybridCredit[];
  inventory: InventoryEntry[];
  libraries: LibraryEntry[];
  agility: AgilityAssessment;
  grades: Grades;
  verdict: VerdictResult;
  /** Present only when requested and the verdict is ranked. */
  score?: Score;
  /** Baseline comparison, when requested. */
  baseline?: {
    comparedWith: string;
    added: string[];
    removed: string[];
    changed: string[];
    verdictChange?: { from: VerdictValue; to: VerdictValue };
  };
}