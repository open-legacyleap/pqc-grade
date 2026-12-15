import Link from "next/link";

// Shared site header. Static anchors only: no repository-derived data, no
// API calls (design D3: every route is a committed document).
export function SiteHeader() {
  return (
    <header className="site-header">
      <Link href="/" className="site-wordmark">
        PQC Grade
      </Link>
      <nav aria-label="Primary">
        <Link href="/samples/">Samples</Link>
        <Link href="/method/">Method</Link>
      </nav>
    </header>
  );
}
