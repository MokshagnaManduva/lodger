import type { Metadata } from "next";

import { Container } from "@/components/layout/Container";
import { PackCard } from "@/components/gallery/PackCard";
import { Button } from "@/components/ui/Button";
import { listPacks } from "@/lib/packs";

export const metadata: Metadata = {
  title: "Characters",
  description:
    "Every character available for Lodger, and how to make your own. A character is " +
    "a folder of images and settings, not a program.",
};

/**
 * The character gallery.
 *
 * Built from the real manifests in the repository's Packs directory. Adding a character
 * to the repository adds it here — this page does not list anything by name.
 */
export default function PacksIndexPage() {
  const packs = listPacks();

  return (
    <Container className="py-12">
      <div className="flex max-w-reading flex-col gap-3">
        <h1 className="text-title uppercase text-ink">Characters</h1>
        <p className="text-ink-muted">
          A character is a folder containing its drawings and a description of how it
          behaves. It contains no code, so installing one cannot run anything on your
          machine — and the app treats the characters it ships with exactly like one you
          add yourself.
        </p>
      </div>

      {packs.length > 0 ? (
        <ul className="mt-10 grid gap-8 lg:grid-cols-2">
          {packs.map((pack) => (
            <PackCard key={pack.id} pack={pack} headingLevel="h2" />
          ))}
        </ul>
      ) : (
        // Reachable, and deliberately supported: the app itself must work with no
        // characters installed, and so must this page.
        <p className="mt-10 border-3 border-ink bg-note p-5 text-ink-muted">
          No characters found in the repository.
        </p>
      )}

      <section
        className="mt-14 max-w-reading panel p-6"
        aria-labelledby="authoring-heading"
      >
        <h2 id="authoring-heading" className="text-heading text-ink">
          Make your own
        </h2>
        <p className="mt-2 text-ink-muted">
          The format is documented and deliberately small: the only required file is a
          manifest describing your drawings, how long each frame lasts and what your
          character does next. One image, one animation and one behaviour is a complete
          character — everything else has a sensible default.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button href="/docs/pack-format" variant="primary">
            Read the format
          </Button>
        </div>
      </section>
    </Container>
  );
}
