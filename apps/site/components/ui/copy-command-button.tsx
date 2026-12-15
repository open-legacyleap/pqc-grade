"use client";

import { useState } from "react";

// Tiny clipboard enhancement for CommandBlock (change marketing-wow-site,
// design D5): copies the exact command, falls back to a selection copy when
// the async clipboard API is unavailable, and announces outcome in a live
// region. The command text itself is server-rendered and never depends on
// this control.
export function CopyCommandButton({ command }: { command: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");

  async function copy() {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(command);
        setStatus("copied");
        return;
      }
      throw new Error("clipboard unavailable");
    } catch {
      try {
        const textarea = document.createElement("textarea");
        textarea.value = command;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.top = "0";
        textarea.style.left = "0";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        const copied =
          typeof document.execCommand === "function" &&
          document.execCommand("copy");
        document.body.removeChild(textarea);
        if (!copied) throw new Error("copy command rejected");
        setStatus("copied");
      } catch {
        setStatus("error");
      }
    }
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={copy}
        className="rounded border border-accent-300/60 bg-ink-950 px-2.5 py-1 font-mono text-xs font-medium text-accent-200 transition-colors hover:border-accent-200 hover:bg-accent-400/15 focus-visible:outline-accent-300"
      >
        {status === "copied" ? "Copied" : "Copy"}
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {status === "copied"
          ? "Command copied to clipboard."
          : status === "error"
            ? "Copy failed. Select the command text to copy it."
            : ""}
      </span>
    </span>
  );
}
