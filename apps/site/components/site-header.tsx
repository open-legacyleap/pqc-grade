import Link from "next/link";

// Shared site header. Static anchors only: no repository-derived data, no
// API calls (design D3: every route is a committed document).
export function SiteHeader() {
  return (
    <header className="site-header sticky top-0 z-10 border-b border-ink-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-report items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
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
        <nav aria-label="Primary" className="flex items-center gap-6">
          <Link
            href="/samples/"
            className="text-sm font-medium text-ink-600 hover:text-ink-950"
          >
            Samples
          </Link>
          <Link
            href="/method/"
            className="text-sm font-medium text-ink-600 hover:text-ink-950"
          >
            Method
          </Link>
        </nav>
      </div>
    </header>
  );
}
