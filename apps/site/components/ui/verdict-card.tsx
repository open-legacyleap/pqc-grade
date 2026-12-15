import type { ReactNode } from "react";

import { cx } from "@/components/ui/cx";
import { StatusChip } from "@/components/ui/status-chip";
import { verdictStatus, type Verdict } from "@/lib/status";

// Verdict band: labelled status chip plus the sealed verdict context.
// `testId` is placed on the wrapper so existing sealed-value assertions keep
// matching the full verdict summary text.
export function VerdictCard({
  verdict,
  profile,
  ranked,
  confidence,
  basis,
  reason,
  testId,
  className,
  children,
}: {
  verdict: Verdict;
  profile: string;
  ranked?: boolean;
  confidence?: string;
  basis?: string;
  reason?: string;
  testId?: string;
  className?: string;
  children?: ReactNode;
}) {
  const unranked = ranked === false;
  return (
    <div
      className={cx(
        "rounded-card border border-ink-200 bg-white p-5 sm:p-6",
        className,
      )}
      data-testid={testId}
    >
      <div className="flex flex-wrap items-center gap-3">
        <p className="font-mono text-xs font-medium uppercase tracking-wide text-ink-500">
          Verdict
        </p>
        <StatusChip token={verdictStatus(verdict)}>{verdict}</StatusChip>
      </div>
      <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <div className="flex flex-wrap gap-x-2">
          <dt className="text-ink-500">Profile</dt>
          <dd className="min-w-0 font-mono break-words text-ink-900">{profile}</dd>
        </div>
        {ranked !== undefined ? (
          <div className="flex flex-wrap gap-x-2">
            <dt className="text-ink-500">Ranking</dt>
            <dd className="text-ink-900">
              {unranked
                ? `unranked${reason ? ` (${reason})` : ""}`
                : "ranked"}
            </dd>
          </div>
        ) : null}
        {confidence ? (
          <div className="flex flex-wrap gap-x-2">
            <dt className="text-ink-500">Confidence</dt>
            <dd className="font-mono text-ink-900">{confidence}</dd>
          </div>
        ) : null}
        {basis ? (
          <div className="flex flex-wrap gap-x-2">
            <dt className="text-ink-500">Basis</dt>
            <dd className="min-w-0 font-mono break-words text-ink-900">{basis}</dd>
          </div>
        ) : null}
      </dl>
      {reason && !unranked ? (
        <p className="mt-3 text-sm leading-relaxed text-ink-600">{reason}</p>
      ) : null}
      {children}
    </div>
  );
}
