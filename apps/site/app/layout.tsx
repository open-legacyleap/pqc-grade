import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";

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
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
