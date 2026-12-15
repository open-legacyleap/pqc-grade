import Link from "next/link";

// Shared site footer: licence and attribution facts, static anchors only.
export function SiteFooter() {
  return (
    <footer className="site-footer border-t border-ink-200">
      <div className="mx-auto flex max-w-report flex-col items-start justify-between gap-3 px-4 py-6 text-sm text-ink-500 sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <p>
          PQC Grade · Apache-2.0 · static analysis only, no network by default
        </p>
        <nav aria-label="Footer" className="flex gap-6">
          <Link href="/method/" className="hover:text-ink-900">
            Method
          </Link>
          <Link href="/samples/" className="hover:text-ink-900">
            Samples
          </Link>
        </nav>
      </div>
    </footer>
  );
}
