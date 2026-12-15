import type { MetadataRoute } from "next";

export const dynamic = "force-static";

import { SITE_BASE, SITE_BASE_PATH } from "@/lib/base-path";

// Build-time robots file (change marketing-wow-site, design D5). The allow
// path and sitemap URL both respect the deployment base.
export default function robots(): MetadataRoute.Robots {
  const base = SITE_BASE.replace(/\/+$/, "");
  return {
    rules: {
      userAgent: "*",
      allow: SITE_BASE_PATH ? `${SITE_BASE_PATH}/` : "/",
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
