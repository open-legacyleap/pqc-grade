// SPDX-License-Identifier: Apache-2.0
// The single build-time deployment value (design D3). Flip SITE_BASE when
// hosting is decided; every internal link, asset, and canonical URL follows.
// Deployed as a GitHub Pages project site at open-legacyleap/pqc-grade.

export const SITE_BASE = "https://open-legacyleap.github.io/pqc-grade";

const parsed = new URL(SITE_BASE);
const pathname = parsed.pathname.replace(/\/+$/, "");

/** basePath/assetPrefix value: the serving path, or "" at an origin root. */
export const SITE_BASE_PATH = pathname === "/" ? "" : pathname;

/** Origin of the deployment, for metadataBase. */
export const SITE_ORIGIN = parsed.origin;
