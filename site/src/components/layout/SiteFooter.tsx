import Link from "next/link";

import { Container } from "@/components/layout/Container";
import { SunMark } from "@/components/ui/SunMark";
import { footerNavigation, siteConfig } from "@/lib/site-config";
import { legalConfig, legalField } from "@/lib/legal-config";

/**
 * The footer shown on every page.
 *
 * It carries the legal navigation. Several of those pages exist precisely so a reader
 * can find them without being told where to look, so they are linked from every page
 * rather than from a single "legal" index.
 *
 * The operator name comes from legal-config, where it is an unfilled marker until
 * someone fills it in — and the build fails while it is unfilled, so this line cannot
 * ship reading "[not yet provided]".
 */

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-20 border-t-3 border-ink bg-note">
      <Container className="flex flex-col gap-7 py-12">
        <div className="flex items-center gap-2.5 text-heading uppercase text-ink">
          <SunMark />
          {siteConfig.name}
        </div>
        <nav aria-label="Legal and site information">
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-small">
            {footerNavigation.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="py-1 font-bold text-ink no-underline decoration-gold decoration-3 underline-offset-4 hover:underline"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex max-w-reading flex-col gap-2 text-small text-ink-muted">
          <p>
            © {year} {legalField(legalConfig.operatorName)}. {siteConfig.name} is free
            and open-source software.
          </p>
          <p>
            This site stores nothing on your device: no cookies, no analytics, no
            third-party scripts.{" "}
            <Link href="/legal/cookies" className="text-accent underline underline-offset-2">
              How that is verified
            </Link>
            .
          </p>
        </div>
      </Container>
    </footer>
  );
}
