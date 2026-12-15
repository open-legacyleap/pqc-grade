import type { MetadataRoute } from "next";

export const dynamic = "force-static";

import { SITE_BASE } from "@/lib/base-path";
import { getSamples } from "@/lib/samples";
import { PRIMARY_NAV } from "@/lib/site-nav";

// Build-time sitemap (change marketing-wow-site, design D5). Static routes
// plus every committed sample; every URL uses the single deployment base.
const BASE = SITE_BASE.replace(/\/+$/, "");

export function sitemapPaths(): string[] {
  const staticPaths = ["/", ...PRIMARY_NAV.map((item) => item.href)];
  const samplePaths = getSamples().map((sample) => `/samples/${sample.slug}/`);
  return [...new Set([...staticPaths, ...samplePaths])];
}

export default function sitemap(): MetadataRoute.Sitemap {
  return sitemapPaths().map((path) => {
    const normalized = path === "/" ? "/" : path.endsWith("/") ? path : `${path}/`;
    return {
      url: `${BASE}${normalized}`,
      changeFrequency: normalized === "/" ? "weekly" : "monthly",
      priority: normalized === "/" ? 1 : 0.7,
    };
  });
}
