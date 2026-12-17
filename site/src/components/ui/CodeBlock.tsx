/**
 * A block of shell commands or configuration, shown as static text.
 *
 * There is no copy-to-clipboard button. That would need a client component and
 * clipboard access for a saving of one keystroke over selecting the text, and every
 * kilobyte of JavaScript shipped here is one the site did not need. If the design calls
 * for one later, it is a small addition — but it should be a decision, not a default.
 */

export interface CodeBlockProps {
  /** The code itself. Newlines are preserved exactly as written. */
  code: string;
  /** Optional caption above the block, e.g. "Install from source". */
  caption?: string;
  className?: string;
}

export function CodeBlock({ code, caption, className = "" }: CodeBlockProps) {
  return (
    <div className={className}>
      {caption ? (
        <p className="mb-2 text-small font-bold text-ink">
          {caption}
        </p>
      ) : null}
      {/* Focusable, so a keyboard user can scroll a line that does not fit. */}
      <pre
        tabIndex={0}
        className="overflow-x-auto bg-night p-4 font-mono text-micro leading-loose text-night-ink shadow-[4px_4px_0_var(--color-taupe)]"
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}
