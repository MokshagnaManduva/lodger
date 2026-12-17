import type { Metadata } from "next";
import Link from "next/link";

import { Container } from "@/components/layout/Container";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { listPacks } from "@/lib/packs";
import { githubBlobUrl, siteConfig } from "@/lib/site-config";

import packageJson from "../../../package.json";

export const metadata: Metadata = {
  title: "Credits and sources",
  description:
    "Every font, image and dependency used on this site, with its source and licence.",
};

/**
 * Attribution page: fonts, artwork and software dependencies.
 *
 * The dependency list is read from package.json at build time rather than typed out, so
 * it cannot fall out of date when a package is added or removed.
 */
export default function CreditsPage() {
  const dependencies = Object.keys(packageJson.dependencies).sort();
  const packs = listPacks();

  return (
    <Container width="reading" className="py-12">
      <header className="flex flex-col gap-3 border-b-3 border-ink pb-6">
        <h1 className="text-title uppercase text-ink">Credits</h1>
        <p className="text-ink-muted">
          Everything this site uses.
        </p>
      </header>

      <div className="prose mt-8">
        <h2>Typefaces</h2>
        <p>
          This site uses no downloaded fonts. Text is set in whatever sans-serif and
          monospace faces your own device already provides — San Francisco on Apple
          devices, Segoe UI on Windows, Roboto on Android, and so on.
        </p>
        <p>
          That is a deliberate choice rather than an omission. Loading a font from a
          hosted font service would make your browser contact a third party and disclose
          your IP address on every visit, and it would add a licence to keep track of.
          Using fonts already on your device avoids both, and the page renders sooner.
        </p>

        <h2>Artwork</h2>
        <p>
          The character artwork and animation previews shown on this site come from the{" "}
          {siteConfig.name} repository. Each character states its own licence, which may
          differ from the application&rsquo;s and may not permit commercial use.
        </p>
        <ul>
          {packs.map((pack) => (
            <li key={pack.id}>
              <Link href={`/packs/${pack.slug}`}>{pack.name}</Link>
              {pack.author ? ` by ${pack.author}` : null}
              {pack.license ? ` — licence stated as ${pack.license}` : null}
            </li>
          ))}
        </ul>
        <p>
          Some intermediate artwork in the repository&rsquo;s reference folders was
          produced with AI image generation as part of the authoring process, then
          re-drawn by hand. That provenance is recorded in the repository&rsquo;s own
          notes. Each character&rsquo;s folder carries its own licence and credits; read
          them before reusing any artwork.
        </p>

        <h2>Software this site is built with</h2>
        <p>
          All of these run when the site is built. None of them is sent to your browser
          as a third-party script, and the site makes no requests to any of their
          servers.
        </p>
        <ul>
          {dependencies.map((name) => (
            <li key={name}>
              <ExternalLink href={`https://www.npmjs.com/package/${name}`}>
                {name}
              </ExternalLink>
            </li>
          ))}
        </ul>
        <p>
          The full dependency tree, including build-time-only tooling, is in{" "}
          <ExternalLink href={githubBlobUrl("site/package.json")}>
            site/package.json
          </ExternalLink>
          , and the reasoning behind each choice is in{" "}
          <ExternalLink href={githubBlobUrl("site/THIRD-PARTY.md")}>
            site/THIRD-PARTY.md
          </ExternalLink>
          .
        </p>

        <h2>Hosting</h2>
        <p>
          Served as static files by GitHub Pages. See the{" "}
          <Link href="/legal/privacy">privacy policy</Link> for what that means for you.
        </p>
      </div>
    </Container>
  );
}
