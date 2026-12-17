import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ClipPreviewGrid } from "@/components/gallery/ClipPreviewGrid";
import { PackStats } from "@/components/gallery/PackStats";
import { Container } from "@/components/layout/Container";
import { CodeBlock } from "@/components/ui/CodeBlock";
import { LookPicker } from "@/components/pet/LookPicker";
import { PetStage } from "@/components/pet/PetStage";
import { Placeholder } from "@/components/ui/Placeholder";
import { describeCapability, describeKnob, findPack, listPacks } from "@/lib/packs";
import { toPlayable } from "@/lib/pet/playable";

/**
 * One character in detail.
 *
 * Everything on this page comes from the character's own manifest. The licence in
 * particular is shown exactly as the manifest states it — the site reports what the
 * pack claims and adds nothing of its own, because the repository does not currently
 * carry a licence file to back a stronger statement.
 */

interface PackPageProps {
  // Next 16: route params are a Promise and must be awaited.
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return listPacks().map((pack) => ({ slug: pack.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: PackPageProps): Promise<Metadata> {
  const { slug } = await params;
  const pack = findPack(slug);

  if (!pack) return {};

  return {
    title: pack.name,
    description: pack.description ?? `${pack.name}, a character for Lodger.`,
  };
}

export default async function PackDetailPage({ params }: PackPageProps) {
  const { slug } = await params;
  const pack = findPack(slug);

  if (!pack) {
    notFound();
  }

  const playable = toPlayable(pack);

  return (
    <>
    {playable ? (
      <div className="checker overflow-x-clip pt-4">
        <PetStage packs={[playable]} across={0.5} className="h-64 [--px:2] sm:h-88 sm:[--px:3]" />
      </div>
    ) : null}
    <Container className="py-12">
      <header className="border-b-3 border-ink pb-10">
        {!playable ? (
          <Placeholder label={pack.name} width={128} height={128} className="mb-6 w-40" />
        ) : null}

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <h1 className="text-title uppercase text-ink">{pack.name}</h1>
            {pack.description ? (
              <p className="text-lead text-ink-muted">{pack.description}</p>
            ) : null}
          </div>

          <dl className="flex flex-wrap gap-x-6 gap-y-2 text-small">
            {pack.author ? (
              <div className="flex gap-2">
                <dt className="text-ink-muted">By</dt>
                <dd className="font-bold text-ink">{pack.author}</dd>
              </div>
            ) : null}
            {pack.version ? (
              <div className="flex gap-2">
                <dt className="text-ink-muted">Version</dt>
                <dd className="font-bold text-ink">{pack.version}</dd>
              </div>
            ) : null}
            {pack.license ? (
              <div className="flex gap-2">
                <dt className="text-ink-muted">Licence</dt>
                <dd className="font-bold text-ink">{pack.license}</dd>
              </div>
            ) : null}
          </dl>

          {pack.license ? (
            <p className="text-micro text-ink-muted">
              The licence above is stated by the character&rsquo;s own manifest. Check
              the character&rsquo;s folder in the repository for the full terms before
              reusing its artwork.
            </p>
          ) : null}
        </div>
      </header>

      <section className="py-10" aria-labelledby="stats-heading">
        <h2 id="stats-heading" className="mb-5 text-heading text-ink">
          What it contains
        </h2>
        <PackStats pack={pack} />
      </section>

      {pack.requires.length > 0 ? (
        <section className="pb-10" aria-labelledby="permissions-heading">
          <h2 id="permissions-heading" className="mb-3 text-heading text-ink">
            Permissions it asks for
          </h2>
          <ul className="flex flex-col gap-2">
            {pack.requires.map((capability) => (
              <li key={capability} className="border-3 border-ink bg-note p-3 text-small">
                <span className="font-mono font-bold text-ink">{capability}</span>
                <span className="text-ink-muted"> — {describeCapability(capability)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {pack.tuning.length > 0 ? (
        <section className="pb-10" aria-labelledby="settings-heading">
          <h2 id="settings-heading" className="mb-3 text-heading text-ink">
            Settings you can change
          </h2>
          <p className="mb-4 max-w-reading text-small text-ink-muted">
            These are in the app&rsquo;s settings. They belong to {pack.name}; another
            character may offer different ones, or none.
          </p>
          <ul className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
            {pack.tuning.map((knob) => (
              <li key={knob.key} className="text-small">
                <p className="font-bold text-ink">{knob.label}</p>
                {knob.description ? (
                  <p className="text-ink-muted">{knob.description}</p>
                ) : null}
                <p className="text-micro text-ink-muted">{describeKnob(knob)}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {pack.looks.length > 0 ? (
        <section className="pb-10" aria-labelledby="looks-heading">
          <h2 id="looks-heading" className="mb-3 text-heading text-ink">
            Looks
          </h2>
          {playable ? <LookPicker pack={playable} /> : null}
        </section>
      ) : null}

      <section className="pb-10" aria-labelledby="animations-heading">
        <h2 id="animations-heading" className="mb-3 text-heading text-ink">
          Every animation
        </h2>
        <p className="mb-5 max-w-reading text-small text-ink-muted">
          All {pack.stats.clipCount} of them. In the app most play once, when there is a
          reason to; here they repeat so you can see them.
        </p>
        <ClipPreviewGrid pack={pack} />
      </section>

      <section className="pb-4" aria-labelledby="install-heading">
        <h2 id="install-heading" className="mb-3 text-heading text-ink">
          Installing a character
        </h2>
        <p className="mb-4 max-w-reading text-small text-ink-muted">
          {pack.name} ships with the app, so there is nothing to install. To add a
          different character, use <strong>Add Character&hellip;</strong> in the menu bar
          and pick its folder. Each import is checked in a staging area first, so a
          faulty character leaves whatever you already had installed untouched. You can
          also place a folder here directly.
        </p>
        <CodeBlock
          code={"~/Library/Application Support/Lodger/Packs/"}
          caption="Where characters live"
        />
      </section>
    </Container>
    </>
  );
}
