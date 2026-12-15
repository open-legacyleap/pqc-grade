// SPDX-License-Identifier: Apache-2.0
// Type declarations for the pure sample-manifest helpers (build tooling).

export interface ManifestEntry {
  slug: string;
  fileName: string;
  envelope: unknown;
  meta?: {
    displayLabel: string;
    repository?: string;
    commit?: string;
    url?: string;
  };
}

export function slugFromFileName(fileName: string): string;
export function isEnvelopeFileName(fileName: string): boolean;
export function metaFileNameForSlug(slug: string): string;
export function validateSampleMeta(raw: unknown, fileName?: string): {
  displayLabel: string;
  repository?: string;
  commit?: string;
  url?: string;
};
export function buildManifestSource(entries: ManifestEntry[]): string;
