import Link from "next/link";
import type { ReactNode } from "react";

/**
 * The site's only button/call-to-action style, in two weights.
 *
 * Everything on this site navigates — nothing submits, because there are no forms — so
 * this always renders a link, never a <button>. That is deliberate: a real link can be
 * opened in a new tab, copied, and is announced correctly by a screen reader.
 */

export type ButtonVariant = "primary" | "secondary";

export interface ButtonProps {
  href: string;
  children: ReactNode;
  variant?: ButtonVariant;
  /** Set for links leaving the site; adds the safe rel and an accessible hint. */
  external?: boolean;
  className?: string;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: "bg-gold hover:bg-gold-light",
  secondary: "bg-surface hover:bg-gold-light",
};

export function Button({
  href,
  children,
  variant = "primary",
  external = false,
  className = "",
}: ButtonProps) {
  const classes =
    "inline-flex items-center justify-center border-3 border-ink px-5 py-2.5 text-small " +
    "font-extrabold text-ink no-underline shadow-control " +
    // Pressed into its own shadow, in two steps: nothing here moves by half a pixel.
    "transition-[translate,box-shadow] duration-75 ease-[steps(2)] active:translate-1 " +
    `active:shadow-none ${variantClasses[variant]} ${className}`;

  if (external) {
    return (
      <a
        href={href}
        className={classes}
        // noopener closes a tabnabbing hole; noreferrer also stops the destination
        // learning which page sent the visitor.
        target="_blank"
        rel="noopener noreferrer"
      >
        {children}
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    );
  }

  if (href.startsWith("#")) {
    return (
      <a href={href} className={classes}>
        {children}
      </a>
    );
  }

  return (
    <Link href={href} className={classes}>
      {children}
    </Link>
  );
}
