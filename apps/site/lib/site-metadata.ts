// SPDX-License-Identifier: Apache-2.0
// Shared site metadata (change marketing-wow-site, design D5). Build-time
// strings and URL fields derived from the single deployment base value.

import type { Metadata } from "next";

import { SITE_BASE } from "./base-path";

export const SITE_TITLE = "PQC Grade";
export const SITE_DESCRIPTION =
  "Static, offline post-quantum readiness scanner: inventories the cryptography in a codebase and states a readiness verdict with evidence.";

const base = SITE_BASE.replace(/\/+$/, "");

export const SITE_METADATA: Metadata = {
  metadataBase: new URL(SITE_BASE),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: SITE_TITLE,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: `${base}/`,
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
};
