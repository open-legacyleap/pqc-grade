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
      <main>
        <h1>Not found</h1>
        <p>
          This page does not exist. The site carries committed documents and
          sealed sample reports only — there is no live or persisted scan
          surface here.
        </p>
        <p>
          <Link href="/">Back to PQC Grade</Link>
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
