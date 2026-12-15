import Link from "next/link";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

// The site's own not-found document (change pqcgrade-web-site, task 2.7):
// served for unknown paths and for sample slugs without a committed
// envelope, linking back to the root route. Static export renders it as
// out/404.html.
export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-report px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="max-w-prose">
          <p className="font-mono text-xs font-medium uppercase tracking-widest text-accent-700">
            404
          </p>
          <h1 className="mt-2">Not found</h1>
          <p className="mt-4 leading-relaxed text-ink-600">
            This page does not exist. The site carries committed documents and
            sealed sample reports only — there is no live or persisted scan
            surface here.
          </p>
          <p className="mt-6">
            <Link
              href="/"
              className="font-medium text-accent-700 hover:underline"
            >
              Back to PQC Grade
            </Link>
          </p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
