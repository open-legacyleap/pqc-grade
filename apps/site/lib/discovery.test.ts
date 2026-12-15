// SPDX-License-Identifier: Apache-2.0
// @vitest-environment node
// Holds the discovery metadata contract (change marketing-wow-site):
// sitemap and robots use the deployment base path, cover static and sample
// routes, and site metadata carries OpenGraph and Twitter fields.

import { describe, expect, test } from "vitest";

import robots from "@/app/robots";
import sitemap, { sitemapPaths } from "@/app/sitemap";
import { SITE_BASE, SITE_BASE_PATH } from "@/lib/base-path";
import { getSamples } from "@/lib/samples";
import { PRIMARY_NAV } from "@/lib/site-nav";
import { SITE_METADATA } from "@/lib/site-metadata";

describe("site discovery metadata and assets", () => {
  const base = SITE_BASE.replace(/\/+$/, "");

  test("sitemap lists static routes and every committed sample under the base path", () => {
    const paths = sitemapPaths();
    expect(paths).toContain("/");
    for (const item of PRIMARY_NAV) expect(paths).toContain(item.href);
    for (const sample of getSamples()) {
      expect(paths).toContain(`/samples/${sample.slug}/`);
    }
    const urls = sitemap().map((entry) => entry.url);
    expect(urls.length).toBe(paths.length);
    for (const url of urls) {
      expect(url.startsWith(`${base}/`)).toBe(true);
    }
  });

  test("robots allows the site and points at the base-path sitemap", () => {
    const result = robots();
    const rules = Array.isArray(result.rules) ? result.rules : [result.rules];
    const allow = rules.flatMap((rule) =>
      Array.isArray(rule.allow) ? rule.allow : rule.allow ? [rule.allow] : [],
    );
    const expectedAllow = SITE_BASE_PATH ? `${SITE_BASE_PATH}/` : "/";
    expect(allow).toContain(expectedAllow);
    expect(result.sitemap).toBe(`${base}/sitemap.xml`);
  });

  test("site metadata carries OpenGraph and Twitter card fields", () => {
    const og = SITE_METADATA.openGraph as Record<string, unknown>;
    expect(og).toBeTruthy();
    expect(og.title).toBe("PQC Grade");
    expect(og.type).toBe("website");
    const twitter = SITE_METADATA.twitter as Record<string, unknown>;
    expect(twitter).toBeTruthy();
    expect(twitter.card).toBe("summary_large_image");
    expect(twitter.title).toBe("PQC Grade");
    expect(String(SITE_METADATA.metadataBase)).toContain(SITE_BASE);
  });
});
