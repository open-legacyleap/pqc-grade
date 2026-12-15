import Link from "next/link";

import { ASSESSMENT_URL, PRIMARY_NAV, REPOSITORY_URL } from "@/lib/site-nav";

// Shared site header. Static anchors only: no repository-derived data, no
// API calls (design D3: every route is a committed document).
export function SiteHeader() {
  return (
    <header className="site-header sticky top-0 z-10 border-b border-ink-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex min-h-16 max-w-report flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="site-wordmark inline-flex items-center gap-2 text-base font-semibold text-ink-950 hover:text-accent-700"
        >
          <span
            className="inline-block h-2.5 w-2.5 rounded-sm bg-accent-600"
            aria-hidden="true"
          />
          PQC Grade
        </Link>
        <nav aria-label="Primary" className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {PRIMARY_NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-ink-600 hover:text-ink-950"
            >
              {item.label}
            </Link>
          ))}
          {REPOSITORY_URL ? (
            <a
              href={REPOSITORY_URL}
              className="text-sm font-medium text-ink-600 hover:text-ink-950"
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub
            </a>
          ) : null}
          <a
            href={ASSESSMENT_URL}
            className="text-sm font-semibold text-accent-700 hover:text-accent-800 hover:underline"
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
