import type { Metadata } from "next";

import "@carbon/styles/css/styles.css";
import "@ibm/plex/css/ibm-plex.css";
import "./globals.css";

import { SITE_BASE } from "@/lib/base-path";

export const metadata: Metadata = {
  title: "PQC Grade",
  description:
    "Static, offline post-quantum readiness scanner: inventories the cryptography in a codebase and states a readiness verdict with evidence.",
  metadataBase: new URL(SITE_BASE),
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
