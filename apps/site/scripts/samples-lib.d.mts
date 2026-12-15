// SPDX-License-Identifier: Apache-2.0
// Type declarations for the pure sample-manifest helpers (build tooling).

export interface ManifestEntry {
  slug: string;
  fileName: string;
  envelope: unknown;
}

export function slugFromFileName(fileName: string): string;

export function buildManifestSource(entries: ManifestEntry[]): string;
