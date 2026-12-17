"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { SpritePlayer } from "@/components/pet/SpritePlayer";
import { pickClip, type PlayablePack } from "@/lib/pet/playable";

/**
 * One animation as the drawings it is made of.
 *
 * Run a pointer along the strip, or use the slider, and the character moves. It explains
 * what a character is faster than a paragraph about sprite sheets.
 */

export interface FlipbookSectionProps {
  heading: string;
  introduction: string;
  pack: PlayablePack;
  clips: string[];
}

export function FlipbookSection({ heading, introduction, pack, clips }: FlipbookSectionProps) {
  const [frame, setFrame] = useState<number | null>(null);
  const clip = pickClip(pack, clips);
  const frames = pack.clips[clip].frames;

  return (
    <section
      className="border-t-3 border-ink bg-surface-sunken py-16 sm:py-24"
      aria-labelledby="flipbook-heading"
    >
      <div className="mx-auto flex max-w-page flex-col gap-10 px-gutter">
        <div className="grid items-center gap-8 lg:grid-cols-[1fr_auto]">
          <div className="flex max-w-reading flex-col items-start gap-5">
            <h2 id="flipbook-heading" className="text-title uppercase text-ink">
              {heading}
            </h2>
            <p className="text-lead text-ink-muted">{introduction}</p>
            <Button href="/docs/pack-format">Make a character</Button>
          </div>
          <div className="panel justify-self-center bg-gold-light [--px:2]">
            <SpritePlayer pack={pack} clip={clip} frame={frame ?? undefined} />
          </div>
        </div>

        <div onPointerLeave={() => setFrame(null)}>
          <div
            aria-hidden="true"
            className="grid auto-cols-[minmax(5rem,1fr)] grid-flow-col gap-[3px] overflow-x-auto border-3 border-ink bg-ink [--px:1]"
          >
            {frames.map((item, index) => (
              <span
                // The same drawing can appear twice in one animation.
                key={index}
                onPointerEnter={() => setFrame(index)}
                className={`flex h-28 justify-center overflow-hidden ${
                  index === frame ? "bg-gold" : "bg-surface"
                }`}
              >
                <SpritePlayer pack={pack} clip={clip} frame={index} className="-mt-2" />
              </span>
            ))}
          </div>

          <label className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-small font-bold text-ink">
            Flip through {frames.length} drawings
            <input
              type="range"
              min={0}
              max={frames.length - 1}
              value={frame ?? 0}
              onChange={(event) => setFrame(Number(event.target.value))}
              onBlur={() => setFrame(null)}
              aria-valuetext={`Drawing ${(frame ?? 0) + 1} of ${frames.length}`}
              className="slider min-w-48 flex-1"
            />
          </label>
        </div>
      </div>
    </section>
  );
}
