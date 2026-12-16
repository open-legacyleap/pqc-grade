import type { ReactNode } from "react";

import { cx } from "@/components/ui/cx";

// Neutral notice panel (illustrative labels and coverage notices). No status
// color: the left rule is a neutral ink accent.
export function Callout({
  title,
  children,
  className,
  "data-testid": testId,
}: {
  title?: ReactNode;
  children: ReactNode;
  className?: string;
  "data-testid"?: string;
}) {
  return (
    <div
      data-testid={testId}
      className={cx(
        "rounded-card border border-ink-200 border-l-4 border-l-ink-400 bg-ink-50 px-4 py-3 text-sm leading-relaxed break-words text-ink-700",
        className,
      )}
    >
      {title ? <strong className="font-semibold text-ink-900">{title}</strong> : null}
      {title ? " " : null}
      {children}
    </div>
  );
}
