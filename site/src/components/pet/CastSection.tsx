"use client";

import Link from "next/link";
import { useState } from "react";

import { LookPicker } from "@/components/pet/LookPicker";
import { SpritePlayer } from "@/components/pet/SpritePlayer";
import { pickClip, type PlayablePack } from "@/lib/pet/playable";
import { updateSite, useSite } from "@/lib/pet/store";

/** Choose who moves in, and what they wear. They say hello when chosen. */

export interface CastSectionProps {
  heading: string;
  introduction: string;
  packs: PlayablePack[];
}

export function CastSection({ heading, introduction, packs }: CastSectionProps) {
  const site = useSite();
  const pack = packs.find((p) => p.slug === site.character) ?? packs[0];
  const [greeting, setGreeting] = useState(false);

  return (
    <section id="characters" className="scroll-mt-4 py-16 sm:py-24" aria-labelledby="cast-heading">
      <div className="mx-auto flex max-w-page flex-col gap-10 px-gutter">
        <div className="flex max-w-reading flex-col gap-4">
          <h2 id="cast-heading" className="text-title uppercase text-ink">
            {heading}
          </h2>
          <p className="text-lead text-ink-muted">{introduction}</p>
        </div>

        <div className="panel grid shadow-olive lg:grid-cols-2">
          <div
            aria-hidden="true"
            className="relative h-80 overflow-hidden border-b-3 border-ink bg-olive-light [--px:2] sm:h-[28rem] sm:[--px:3] lg:h-auto lg:min-h-[30rem] lg:border-e-3 lg:border-b-0"
          >
            <span className="checker absolute inset-x-0 bottom-0 h-1/5 border-t-3 border-ink bg-taupe" />
            <span
              className="absolute left-1/2"
              style={{
                bottom: `calc(20% - var(--px) * ${pack.cell.h - pack.ground.y}px)`,
                marginLeft: `calc(var(--px) * ${-pack.ground.x}px)`,
              }}
            >
              <SpritePlayer
                // A fresh start each time, so choosing again says hello again.
                key={`${pack.slug}-${greeting}`}
                pack={pack}
                clip={pickClip(pack, greeting ? ["tip_hat", "greet", "watch"] : ["idle"])}
                onEnd={greeting ? () => setGreeting(false) : undefined}
              />
            </span>
          </div>

          <div className="flex min-w-0 flex-col items-start gap-6 p-6 sm:p-8">
            <div className="flex flex-wrap gap-3" role="group" aria-label="Choose a character">
              {packs.map((option) => (
                <button
                  key={option.slug}
                  type="button"
                  aria-pressed={option.slug === pack.slug}
                  onClick={() => {
                    updateSite({ character: option.slug });
                    setGreeting(true);
                  }}
                  className="chip text-lead"
                >
                  {option.name}
                </button>
              ))}
            </div>

            <p className="max-w-[46ch] text-lead text-ink">{pack.description}</p>
            <LookPicker pack={pack} onPick={() => setGreeting(true)} />

            <Link
              href={`/packs/${pack.slug}`}
              className="mt-auto font-bold text-ink underline decoration-gold decoration-3 underline-offset-4 hover:decoration-ink"
            >
              See everything {pack.name} does
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
