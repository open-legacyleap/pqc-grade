// SPDX-License-Identifier: Apache-2.0
// Shared site navigation (change expand-site-reference-and-samples,
// design D9). Static links only.

export const PRIMARY_NAV = [
  { href: "/samples/", label: "Samples" },
  { href: "/method/", label: "Method" },
  { href: "/rules/", label: "Rules" },
  { href: "/standards/", label: "Standards" },
  { href: "/outputs/", label: "Outputs" },
] as const;

export const ASSESSMENT_URL = "https://www.legacyleap.ai/legacy-codebase-assessment";

/**
 * Canonical repository URL. Left null until a public repository URL is
 * configured; the header shows the GitHub link only when it is set.
 */
export const REPOSITORY_URL: string | null = null;
