"use client";

import { useState } from "react";

/** Commands to paste into Terminal, with a button that copies them. */
export function CopyCommand({ code, caption }: { code: string; caption: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // The browser refused. The text is right there to select by hand.
    }
  }

  return (
    <div className="min-w-0">
      <div className="mb-2 flex items-center justify-between gap-4">
        <p className="text-small font-bold">{caption}</p>
        <button type="button" onClick={copy} className="chip">
          {copied ? "Copied" : "Copy"}
        </button>
        <span className="sr-only" role="status">
          {copied ? "Commands copied" : ""}
        </span>
      </div>
      {/* Focusable, so a keyboard user can scroll a line that does not fit. */}
      <pre
        tabIndex={0}
        className="overflow-x-auto border-3 border-ink bg-night p-4 font-mono text-micro leading-loose text-night-ink"
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}
