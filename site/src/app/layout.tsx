import type { Metadata } from "next";

import "./globals.css";

import { ConsentBanner } from "@/components/legal/ConsentBanner";
import { LoosePet } from "@/components/pet/LoosePet";
import { FrameGuard } from "@/components/layout/FrameGuard";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SkipLink } from "@/components/ui/SkipLink";
import { contentSecurityPolicy, siteConfig } from "@/lib/site-config";

/**
 * The shell every page renders inside: skip link, header, main region, footer.
 *
 * No font is loaded from a CDN. The type stack is system fonts defined in globals.css,
 * which means no request leaves the visitor's browser to a third party and no font
 * licence needs tracking. See THIRD-PARTY.md.
 */

export const metadata: Metadata = {
  title: {
    default: `${siteConfig.name} — ${siteConfig.tagline}`,
    template: `%s — ${siteConfig.name}`,
  },
  description: siteConfig.description,
  // No verification tags, no analytics ids, no social pixels: nothing here contacts a
  // third party or identifies a visitor.
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      {/*
        These are rendered here rather than inside an explicit <head> element. React 19
        hoists <meta> into the head on its own, and writing <head> by hand in an App
        Router layout produced a hydration mismatch (React error #418).

        Browser-enforced restrictions, declared in the document because the host cannot
        send headers. See src/lib/site-config.ts for what each directive buys, and
        COMPLIANCE.md for the parts that genuinely require a header.
      */}
      <meta httpEquiv="Content-Security-Policy" content={contentSecurityPolicy} />
      {/*
        Do not leak the full URL of the page a visitor came from to other sites. Sends
        only the origin cross-origin, and nothing at all when downgrading to http.
      */}
      <meta name="referrer" content="strict-origin-when-cross-origin" />
      <body className="flex min-h-screen flex-col">
        {/* First thing in the body, so it runs before any of the page is clickable. */}
        <FrameGuard />
        <SkipLink />
        <SiteHeader />
        {/* tabIndex -1 makes the skip link's target focusable, so focus actually lands
            here rather than only scrolling the page. */}
        <main id="main-content" tabIndex={-1} className="flex-1">
          {children}
        </main>
        <SiteFooter />
        <LoosePet />
        <ConsentBanner />
      </body>
    </html>
  );
}
