import Link from "next/link";

import { Container } from "@/components/layout/Container";
import { MotionToggle } from "@/components/layout/MotionToggle";
import { SunMark } from "@/components/ui/SunMark";
import { primaryNavigation, siteConfig } from "@/lib/site-config";

/**
 * The header shown on every page.
 *
 * The GitHub link lives here so it is reachable from anywhere on the site, not only
 * from the landing page's dedicated section. For an open-source project the repository
 * is the product, so it gets permanent placement.
 *
 * There is no mobile hamburger menu. With four links the navigation fits on a phone
 * without one, and a disclosure menu would mean shipping JavaScript and getting focus
 * management right for no benefit at this size. Revisit if the navigation grows.
 */

export function SiteHeader() {
  return (
    <header className="border-b-3 border-ink bg-note">
      <Container className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
        {/* The wordmark is marked with the emblem the character carries, drawn rather
            than set as a glyph, so the site and the app icon share one sign. */}
        <Link
          href="/"
          className="group flex items-center gap-2.5 text-heading uppercase text-ink no-underline"
        >
          <SunMark />
          {siteConfig.name}
        </Link>

        <nav aria-label="Main" className="order-3 w-full sm:order-2 sm:ms-auto sm:w-auto">
          <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-small font-bold">
            {primaryNavigation.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="py-1 text-ink no-underline decoration-gold decoration-3 underline-offset-4 hover:underline"
                >
                  {link.label}
                </Link>
              </li>
            ))}
            <li>
              <a
                href={siteConfig.repoUrl}
                className="py-1 text-ink no-underline decoration-gold decoration-3 underline-offset-4 hover:underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                GitHub
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          </ul>
        </nav>
        {/* Beside the name on a phone, at the end of the row everywhere else. */}
        <div className="order-2 sm:order-3">
          <MotionToggle />
        </div>
      </Container>
    </header>
  );
}
