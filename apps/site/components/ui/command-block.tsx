import { CopyCommandButton } from "@/components/ui/copy-command-button";
import { cx } from "@/components/ui/cx";

// Static command surface with a tiny progressive-enhancement copy control
// (change marketing-wow-site, design D5). The command remains visible and
// selectable without JavaScript.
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
          <span className="select-none text-accent-300" aria-hidden="true">
            ${" "}
          </span>
          {command}
        </code>
      </pre>
      <div className="mt-3 flex justify-end">
        <CopyCommandButton command={command} />
      </div>
    </div>
  );
}
