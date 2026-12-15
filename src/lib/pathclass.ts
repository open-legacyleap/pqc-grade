// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 achalaggarwal-leap
//
// Portions of this file are derived from the leapscore project
// (https://github.com/open-legacyleap/leapscore), licensed under the Apache
// License, Version 2.0. Modified for PQC Grade: the PathClass type and the
// discounted-class constant are imported from the PQC Grade type model instead
// of being redefined; the classification regexes, precedence and read priority
// are ported unchanged (they encode accumulated accuracy fixes). See
// THIRD_PARTY.md for the ledger entry.

import {
  DISCOUNTED_PATH_CLASSES,
  type PathClass,
} from "../types.js";

export type { PathClass };

/** Discounted classes: reported, never a 0/1 driver. */
export const DISCOUNTED: ReadonlySet<PathClass> = new Set(DISCOUNTED_PATH_CLASSES);

const VENDORED = /(^|\/)(vendor|vendored|third[_-]?party|thirdparty|node_modules|bower_components|external|externals|deps|Pods|packages\/[^/]+\/vendor)(\/|$)/i;
const FIXTURE = /(^|\/)(fixtures?|testdata|test[_-]?data|__fixtures__|mocks?|__mocks__|stubs?|snapshots?|__snapshots__|testresources|test-resources)(\/|$)/i;
const TEST_DIR = /(^|\/)(tests?|spec|specs|__tests__|e2e|integration[_-]?tests?|unit[_-]?tests?|src\/test|testing)(\/|$)/i;
const TEST_FILE = /(^|\/)(test_[^/]+\.py|[^/]+_test\.(py|go|rb|exs?)|[^/]+\.(test|spec)\.[cm]?[jt]sx?|[^/]+_spec\.rb|[^/]+Tests?\.(java|kt|cs|vb|scala|php|swift)|[^/]+IT\.java|conftest\.py)$/;
const DOTNET_TEST_PROJECT = /(^|\/)[^/]+\.(Tests?|UnitTests|IntegrationTests|Specs)(\/|$)/;
const EXAMPLE = /(^|\/)(examples?|samples?|demos?|docs?|documentation|tutorials?|playground|sandbox|benchmarks?)(\/|$)/i;
/** Core signals: path segments or file stems naming money / auth / PII / crypto surfaces. */
const CORE = /(^|[\/_.-])(auth|authn|authz|authentication|authorization|login|logout|signin|signup|session|sessions|token|tokens|jwt|jws|jwe|oauth2?|oidc|sso|saml|password|passwd|credential|credentials|crypto|cryptography|security|secure|cipher|encryption|encrypt|keys?|keystore|kms|tls|ssl|certs?|certificates?|payment|payments|billing|checkout|invoice|wallet|pii|user|users|account|accounts|identity|iam|customer|customers|patient|ssn)([\/_.-]|s?$)/i;
/** A security name at the *end* of a compound lowercase stem or segment (`insecurity`, `appsecurity`, `oauthauth`).
 * The word-boundary test above cannot see these. `keys?`/`users?` are deliberately
 * not narrowed: that demoted genuine account and key-handling files. */
const COMPOUND_CORE = /(?:security|auth|crypto|password)$/;

/** Classify a repo-relative path. Precedence: vendored > fixture > test > example > core > non-core. */
export function classifyPath(path: string): PathClass {
  const p = path.replace(/\\/g, "/").replace(/^\.\//, "");
  if (VENDORED.test(p)) return "vendored";
  if (FIXTURE.test(p)) return "fixture";
  if (TEST_DIR.test(p) || TEST_FILE.test(p) || DOTNET_TEST_PROJECT.test(p)) return "test";
  if (EXAMPLE.test(p)) return "example";
  // Core is judged on the path without its extension so `auth.ts` and `auth/` both count.
  const stem = p.replace(/\.[A-Za-z0-9]+$/, "");
  // camelCase stems (`AuthService`, `JwtSigner`) split into words before matching.
  const words = stem.replace(/([a-z0-9])([A-Z])/g, "$1_$2");
  if (CORE.test(words)) return "core";
  if (words.split("/").some((seg) => COMPOUND_CORE.test(seg))) return "core";
  return "non-core";
}

/** Read priority so a byte-capped walk covers what grades first:
 * core → non-core → discounted. Lower is earlier. */
export function readPriority(cls: PathClass): number {
  if (cls === "core") return 0;
  if (cls === "non-core") return 1;
  return 2;
}