/**
 * Single source of truth for site-wide identity, navigation and content selection.
 *
 * Copy lives here rather than inline in JSX so that wording can be revised without
 * reading component code. If you are changing text on the site, start here.
 */

export const siteConfig = {
  name: "Lodger",
  tagline: "A small character that lives on your desktop.",
  description:
    "Lodger puts a small character on your Mac. They stroll along the bottom of your " +
    "screen, notice your cursor, and nod off when it gets quiet. Free and open source.",

  repoUrl: "https://github.com/MokshagnaManduva/lodger",
  repoOwner: "MokshagnaManduva",
  repoName: "lodger",

  /** Minimum macOS version the app supports, as stated in the repository README. */
  minimumMacOS: "macOS 14",
} as const;

/** Where a repository file lives on GitHub, for links that leave the site. */
export function githubBlobUrl(repoRelativePath: string): string {
  return `${siteConfig.repoUrl}/blob/main/${repoRelativePath}`;
}

/**
 * Prefixes a path under `public/` with the deployment's base path.
 *
 * Required for every plain <img> and every other hand-written asset URL. `next/link`
 * and `next/image` apply `basePath` themselves, but a raw `src` attribute does not —
 * so on a GitHub project page served from `/lodger`, `src="/proof/x.png"` resolves to
 * `/proof/x.png` and 404s. This is the single easiest way to ship a site that works
 * locally and is visibly broken in production, which is why it lives in one function
 * that verify-build.mjs checks the output of.
 */
export function assetPath(publicPath: string): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  return `${basePath}${publicPath}`;
}

/**
 * The Content Security Policy, delivered in a `<meta http-equiv>` tag.
 *
 * It belongs in an HTTP header. GitHub Pages cannot send one — live Pages responses
 * carry no `content-security-policy` at all and there is no setting to add it — so the
 * meta form is what is available. Most directives work identically either way.
 *
 * **What the meta form cannot do:** `frame-ancestors`, `report-uri` and sandbox are
 * ignored in a meta tag by specification. `frame-ancestors` is the one that stops other
 * sites embedding this page, so it is handled separately and imperfectly by FrameGuard.
 * COMPLIANCE.md records the header configuration needed to do it properly.
 *
 * Why each directive is here:
 *
 *   default-src 'self'      nothing loads from another origin unless listed below.
 *                           This is the browser-enforced version of the promise the
 *                           privacy policy makes.
 *   script-src              'unsafe-inline' is required: Next's static export emits an
 *                           inline hydration script and the frame guard must run inline
 *                           before paint. Nonces need a server, which a static export
 *                           does not have.
 *   style-src               'unsafe-inline' is required for the small inline styles
 *                           React emits.
 *   img-src 'self' data:    site images, plus data: URIs for any inlined icon.
 *   connect-src 'self'      no telemetry or analytics beacon can be added silently.
 *   form-action 'none'      there are no forms; an injected one could not post anywhere.
 *   base-uri 'none'         blocks a <base> tag from re-pointing every relative URL.
 *   object-src 'none'       no plugins, ever.
 *   frame-src 'none'        this page embeds nobody, so nothing can be framed into it.
 *   upgrade-insecure-requests  any stray http:// subresource is fetched over https.
 */
export const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "form-action 'none'",
  "base-uri 'none'",
  "object-src 'none'",
  "frame-src 'none'",
  "upgrade-insecure-requests",
].join("; ");

export interface NavigationLink {
  href: string;
  label: string;
}

export const primaryNavigation: NavigationLink[] = [
  { href: "/packs", label: "Characters" },
  { href: "/docs/pack-format", label: "Make your own" },
];

export const footerNavigation: NavigationLink[] = [
  { href: "/legal/privacy", label: "Privacy" },
  { href: "/legal/terms", label: "Terms" },
  { href: "/legal/cookies", label: "Cookies" },
  { href: "/legal/refunds", label: "Refunds" },
  { href: "/legal/imprint", label: "Site details" },
  { href: "/legal/data-request", label: "Your data" },
  { href: "/accessibility", label: "Accessibility" },
  { href: "/credits", label: "Credits" },
];

/**
 * Documents published to the website, in sidebar order.
 *
 * This is an explicit allowlist rather than a glob over `Docs/`. That directory also
 * holds internal working notes (`whats-left.md`, `next-steps.md`, `interaction-plan.md`)
 * which track unfinished work and should not appear as public documentation. Adding a
 * document to the site is a deliberate act: add an entry here.
 */
export interface PublishedDocument {
  /** Filename inside the repository's `Docs/` directory. */
  sourceFile: string;
  /** URL segment, so the page is served at `/docs/<slug>`. */
  slug: string;
  title: string;
  summary: string;
}

export const publishedDocuments: PublishedDocument[] = [
  {
    sourceFile: "PACK_FORMAT.md",
    slug: "pack-format",
    title: "Make a character",
    summary:
      "Everything that can go in a character's folder: drawings, timing, behaviour, " +
      "looks and settings.",
  },
];
