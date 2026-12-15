import { cx } from "@/components/ui/cx";

// Static command surface: no clipboard or client JS in v1 (design D7).
export function CommandBlock({
  command,
  className,
}: {
  command: string;
  className?: string;
}) {
  return (
    <div
      className={cx(
        "min-w-0 max-w-full rounded-card border border-ink-800 bg-ink-950 p-3 shadow-sm sm:p-5",
        className,
      )}
    >
      <pre className="whitespace-pre-wrap break-words text-xs leading-relaxed text-ink-50 sm:whitespace-pre sm:text-sm">
        <code className="font-mono">
          <span className="select-none text-accent-400" aria-hidden="true">
            ${" "}
          </span>
          {command}
        </code>
      </pre>
    </div>
  );
}
