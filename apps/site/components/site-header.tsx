import Link from "next/link";

import { cx } from "@/components/ui/cx";
import { ASSESSMENT_URL, PRIMARY_NAV, REPOSITORY_URL } from "@/lib/site-nav";

// Shared site header. Static anchors only: no repository-derived data, no
// API calls (design D3: every route is a committed document). The home route
// passes `overHero` so HeroHeaderSync can switch it from the default solid
// white bar to a transparent over-hero treatment while the dark band is in
// view; without JS it stays solid and legible.
export function SiteHeader({ overHero = false }: { overHero?: boolean }) {
  const dark = overHero
    ? [
        "data-[hero-active=true]:border-transparent",
        "data-[hero-active=true]:bg-transparent",
        "data-[hero-active=true]:backdrop-blur-none",
      ].join(" ")
    : "";
  return (
    <header
      id="site-header"
      data-over-hero={overHero ? "true" : undefined}
      className={cx(
        "site-header group z-10 border-b border-ink-200 bg-white/95 backdrop-blur transition-colors duration-200",
        overHero ? "fixed inset-x-0 top-0" : "sticky top-0",
        dark,
      )}
    >
      <div className="mx-auto flex min-h-16 max-w-report flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="site-wordmark inline-flex items-center gap-2 text-base font-semibold text-ink-950 transition-colors hover:text-accent-700 group-data-[hero-active=true]:text-ink-50 group-data-[hero-active=true]:hover:text-white"
        >
          <span
            className="inline-block h-2.5 w-2.5 rounded-sm bg-accent-600 group-data-[hero-active=true]:bg-accent-300"
            aria-hidden="true"
          />
          PQC Grade
        </Link>
        <nav
          aria-label="Primary"
          className="flex flex-wrap items-center gap-x-5 gap-y-2"
        >
          {PRIMARY_NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="site-nav-link text-sm font-medium text-ink-600 transition-colors hover:text-ink-950 group-data-[hero-active=true]:text-ink-200 group-data-[hero-active=true]:hover:text-white"
            >
              {item.label}
            </Link>
          ))}
          {REPOSITORY_URL ? (
            <a
              href={REPOSITORY_URL}
              className="site-nav-link text-sm font-medium text-ink-600 hover:text-ink-950 group-data-[hero-active=true]:text-ink-200 group-data-[hero-active=true]:hover:text-white"
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub
            </a>
          ) : null}
          <a
            href={ASSESSMENT_URL}
            className="site-assessment-link text-sm font-semibold text-accent-700 hover:text-accent-800 hover:underline group-data-[hero-active=true]:text-accent-200 group-data-[hero-active=true]:hover:text-white"
            target="_blank"
            rel="noopener noreferrer"
          >
            $0 Assessment
          </a>
        </nav>
      </div>
    </header>
  );
}
