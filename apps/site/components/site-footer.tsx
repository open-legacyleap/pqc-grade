import Link from "next/link";

import { PRIMARY_NAV, REPOSITORY_URL } from "@/lib/site-nav";

// Shared site footer: licence and attribution facts, static anchors only.
export function SiteFooter() {
  return (
    <footer className="site-footer border-t border-ink-200">
      <div className="mx-auto flex max-w-report flex-col items-start justify-between gap-3 px-4 py-6 text-sm text-ink-500 sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <p>
          PQC Grade · Apache-2.0 · static analysis only, no network by default
        </p>
        <nav aria-label="Footer" className="flex flex-wrap gap-6">
          {PRIMARY_NAV.map((item) => (
            <Link key={item.href} href={item.href} className="hover:text-ink-900">
              {item.label}
            </Link>
          ))}
          {REPOSITORY_URL ? (
            <a
              href={REPOSITORY_URL}
              className="hover:text-ink-900"
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub
            </a>
          ) : null}
        </nav>
      </div>
    </footer>
  );
}
