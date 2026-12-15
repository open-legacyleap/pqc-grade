import type { ReactNode } from "react";

import { cx } from "@/components/ui/cx";

// One grade readout: mono label, prominent tabular value, optional caption.
// The value element carries the test id so sealed-value assertions compare
// only the sealed text.
export function GradeTile({
  label,
  value,
  testId,
  caption,
  className,
}: {
  label: string;
  value: ReactNode;
  testId?: string;
  caption?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        "rounded-card border border-ink-200 bg-white p-4 sm:p-5",
        className,
      )}
    >
      <p className="font-mono text-xs font-medium uppercase tracking-wide text-ink-500">
        {label}
      </p>
      <p
        className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink-950"
        data-testid={testId}
      >
        {value}
      </p>
      {caption ? (
        <p className="mt-1 text-sm leading-snug text-ink-600">{caption}</p>
      ) : null}
    </div>
  );
}
