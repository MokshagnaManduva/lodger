import type { ReactNode } from "react";

/**
 * A raised panel on the page background.
 *
 * The one surface primitive on the site: gallery cards, document cards and callouts all
 * use it, so the whole page reskins from the `--color-surface`, `--color-border` and
 * `--radius-card` tokens rather than from dozens of ad-hoc class lists.
 */

export interface CardProps {
  children: ReactNode;
  /** Renders as <li> when the card sits inside a list, so the markup stays valid. */
  as?: "div" | "li" | "article";
  className?: string;
}

export function Card({ children, as: Element = "div", className = "" }: CardProps) {
  return (
    <Element
      className={`panel p-5 ${className}`}
    >
      {children}
    </Element>
  );
}
