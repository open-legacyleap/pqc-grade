// SPDX-License-Identifier: Apache-2.0
// The verification-state disclosure on the standards route (change
// ship-with-verified-standards). Extracted from the page so the doomed branch
// — a pin that is not verified — stays testable without mocking the data
// module: the component renders whatever editions it is handed.

import { StatusChip } from "@/components/ui/status-chip";

export interface VerificationNoticeEdition {
  title: string;
  edition: string;
  verification: string;
}

export function VerificationNotice({
  editions,
}: {
  editions: readonly VerificationNoticeEdition[];
}) {
  const unverified = editions.filter((e) => e.verification !== "verified");

  if (unverified.length > 0) {
    return (
      <p className="mt-4 rounded-card border border-ink-200 bg-ink-50/60 p-4 text-sm leading-relaxed text-ink-700">
        <StatusChip token="neutral">unverified</StatusChip>{" "}
        {unverified.length === 1
          ? `One pinned edition is not yet verified against its primary source: ${unverified[0].title} (${unverified[0].edition}).`
          : `${unverified.length} pinned editions are not yet verified against their primary sources.`}{" "}
        It is disclosed as unverified and the release gate blocks release until
        its primary source is checked.
      </p>
    );
  }

  return (
    <p className="mt-4 rounded-card border border-ink-200 bg-ink-50/60 p-4 text-sm leading-relaxed text-ink-700">
      <StatusChip token="success">verified</StatusChip> All{" "}
      {editions.length} pinned editions are verified against their primary
      sources.
    </p>
  );
}
