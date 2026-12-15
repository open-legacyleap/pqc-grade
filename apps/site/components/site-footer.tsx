import Link from "next/link";

// Shared site footer: licence and attribution facts, static anchors only.
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <p>
        PQC Grade · Apache-2.0 · static analysis only, no network by default
      </p>
      <nav aria-label="Footer">
        <Link href="/method/">Method</Link>
        <Link href="/samples/">Samples</Link>
      </nav>
    </footer>
  );
}
