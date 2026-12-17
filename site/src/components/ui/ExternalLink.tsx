import type { ReactNode } from "react";

/**
 * A link that leaves the site.
 *
 * Centralised so that two things are always true and never depend on remembering them:
 * `rel="noopener noreferrer"` is set, and the fact that the link opens a new tab is
 * announced to screen-reader users rather than only shown visually.
 *
 * Note the site loads nothing from third parties — these are links a reader chooses to
 * follow, not requests the page makes on their behalf.
 */

export interface ExternalLinkProps {
  href: string;
  children: ReactNode;
  /** Set false to open in the same tab; then no new-tab hint is announced. */
  newTab?: boolean;
  className?: string;
}

export function ExternalLink({
  href,
  children,
  newTab = true,
  className = "",
}: ExternalLinkProps) {
  const classes = `text-accent underline underline-offset-2 hover:text-accent-strong ${className}`;

  if (!newTab) {
    return (
      <a href={href} className={classes} rel="noopener noreferrer">
        {children}
      </a>
    );
  }

  return (
    <a href={href} className={classes} target="_blank" rel="noopener noreferrer">
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
