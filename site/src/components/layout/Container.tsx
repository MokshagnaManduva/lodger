import type { ReactNode } from "react";

/**
 * Horizontal page frame: caps the content width and keeps a gutter at the edges.
 *
 * Used by every page so the side margin is consistent and defined in one place. The
 * gutter matters on phones — content running to the screen edge is the single most
 * common small-screen layout fault.
 */

export interface ContainerProps {
  children: ReactNode;
  /**
   * "page" for normal content, "reading" for long-form prose, which is capped narrower
   * because a line of text much beyond 75 characters is measurably harder to read.
   */
  width?: "page" | "reading";
  className?: string;
}

const widthClasses = {
  page: "max-w-page",
  reading: "max-w-reading",
} as const;

export function Container({
  children,
  width = "page",
  className = "",
}: ContainerProps) {
  return (
    <div className={`mx-auto w-full px-gutter ${widthClasses[width]} ${className}`}>
      {children}
    </div>
  );
}
