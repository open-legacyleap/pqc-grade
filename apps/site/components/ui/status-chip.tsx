import type { ReactNode } from "react";

import { cx } from "@/components/ui/cx";
import type { StatusToken } from "@/lib/status";

// Labelled status chip. Color comes from the [data-status] rules in
// globals.css keyed by the token produced by lib/status.ts; this component
// carries no color literals and never relies on color alone.
export function StatusChip({
  token,
  children,
  className,
}: {
  token: StatusToken;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cx(
        "status-chip inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-xs font-medium uppercase tracking-wide",
        className,
      )}
      data-status={token}
    >
      {children}
    </span>
  );
}
