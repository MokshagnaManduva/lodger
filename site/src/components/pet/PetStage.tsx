"use client";

import { useRef, useState } from "react";

import { LivePet } from "@/components/pet/LivePet";
import type { PagePet } from "@/lib/pet/engine";
import type { PlayablePack } from "@/lib/pet/playable";
import { updateSite, useMotion, useSite } from "@/lib/pet/store";

/**
 * A shelf with someone living on it, and the board in front with the controls.
 *
 * With several characters it offers a choice between them. Either way the one on the
 * shelf can be let out, after which it lives on the bottom edge of the window and follows
 * the visitor from page to page (see LoosePet).
 */

export interface PetStageProps {
  packs: PlayablePack[];
  /** Height and `--px`, as classes. */
  className?: string;
  /** Where along the shelf it lands, 0 to 1. */
  across?: number;
}

export function PetStage({ packs, className = "", across = 0.6 }: PetStageProps) {
  const site = useSite();
  const moving = useMotion();
  const pet = useRef<PagePet | null>(null);
  const [doing, setDoing] = useState("");

  const pack = packs.find((p) => p.slug === site.character) ?? packs[0];
  const isOut = site.loose?.pack.slug === pack.slug;

  function letOut() {
    const feet = pet.current?.feetOnScreen();
    if (feet) updateSite({ loose: { pack, ...feet } });
  }

  return (
    <div>
      <div className={`relative ${className}`}>
        {isOut ? null : (
          // Keyed, so a new character arrives on the shelf rather than morphing into it.
          <LivePet
            key={pack.slug}
            pack={pack}
            petRef={pet}
            start={{ across, up: 260 }}
            onState={setDoing}
          />
        )}
      </div>

      <div className="checker border-y-3 border-ink bg-taupe">
        <div className="mx-auto flex max-w-page flex-wrap items-center gap-x-6 gap-y-3 px-gutter py-4">
          {packs.length > 1 ? (
            <div className="flex gap-3" role="group" aria-label="Who is on the shelf">
              {packs.map((option) => (
                <button
                  key={option.slug}
                  type="button"
                  aria-pressed={option.slug === pack.slug}
                  onClick={() => updateSite({ character: option.slug })}
                  className="chip"
                >
                  {option.name}
                </button>
              ))}
            </div>
          ) : null}

          <p className="min-w-0 flex-1 basis-56 text-small font-bold text-ink">
            {isOut ? (
              <>{pack.name} has gone for a wander. Look down.</>
            ) : moving ? (
              <>
                Go on, pick {pack.name} up.{" "}
                {doing ? (
                  // Decoration for people watching; it changes too often to announce.
                  <span className="font-normal" aria-hidden="true">
                    Currently: {doing.replace(/_/g, " ")}.
                  </span>
                ) : null}
              </>
            ) : (
              <>{pack.name} is standing still. Press &ldquo;Play characters&rdquo; to wake the place up.</>
            )}
          </p>

          {/* Calling them back is a button of its own, wherever on the site they are. */}
          {isOut ? null : (
            <button type="button" className="chip" disabled={!moving} onClick={letOut}>
              Let {pack.name} out
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
