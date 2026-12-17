import Link from "next/link";

import { assetPath } from "@/lib/site-config";
import { ClipSprite } from "@/components/ui/ClipSprite";
import { Placeholder } from "@/components/ui/Placeholder";
import type { PackSummary } from "@/lib/packs";
import { packClip } from "@/lib/scenes";

/**
 * One character in the gallery grid.
 *
 * Everything shown comes from the pack's own manifest. Nothing here knows the name of
 * any particular character, so a second pack dropped into the repository gets a card
 * with no code change — the same property the engine itself guarantees.
 *
 * `previewImage` is either a path the sync script confirmed exists on disk, or null.
 * Components must never guess: a missing file in a static export is a broken image on a
 * live page rather than a build error, so existence is resolved at build time.
 */

export interface PackCardProps {
  pack: PackSummary;
  /** The level that follows the heading above the cards on the page they appear on. */
  headingLevel?: "h2" | "h3";
}

export function PackCard({ pack, headingLevel: Heading = "h3" }: PackCardProps) {
  const resting = packClip(pack, "idle");
  const alt = `${pack.name}, a character for Lodger`;

  return (
    <li className="panel flex flex-col gap-5 p-5 shadow-olive sm:flex-row">
      <div className="grid size-34 shrink-0 place-items-center border-3 border-ink bg-surface-sunken">
        {resting ? (
          <ClipSprite clip={resting} alt={alt} />
        ) : pack.previewImage ? (
          <img
            src={assetPath(pack.previewImage)}
            alt={alt}
            width={128}
            height={128}
            className="pixelated size-32"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <Placeholder label={pack.name} width={128} height={128} className="w-32" />
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Heading className="text-heading">
          <Link
            href={`/packs/${pack.slug}`}
            className="text-ink underline decoration-gold decoration-3 underline-offset-4 hover:decoration-ink"
          >
            {pack.name}
          </Link>
        </Heading>

        {pack.description ? (
          <p className="text-small text-ink-muted">{pack.description}</p>
        ) : null}

        <dl className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-1 text-micro text-ink-muted">
          <div className="flex gap-1">
            <dt>Animations</dt>
            <dd className="font-bold text-ink">{pack.stats.clipCount}</dd>
          </div>
          <div className="flex gap-1">
            <dt>Drawings</dt>
            <dd className="font-bold text-ink">{pack.stats.cellCount}</dd>
          </div>
          {pack.version ? (
            <div className="flex gap-1">
              <dt>Version</dt>
              <dd className="font-bold text-ink">{pack.version}</dd>
            </div>
          ) : null}
        </dl>
      </div>
    </li>
  );
}
