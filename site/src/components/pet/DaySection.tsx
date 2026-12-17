"use client";

import { useEffect, useRef, useState } from "react";

import { SpritePlayer } from "@/components/pet/SpritePlayer";
import { pickClip, type PlayablePack } from "@/lib/pet/playable";

/**
 * A day with a lodger: scroll, and it goes by.
 *
 * The picture stays put while the hours pass it. Each hour is ordinary text in order, so
 * nothing depends on seeing the picture change.
 */

export interface DayMoment {
  /** On the clock, e.g. "9:00". */
  time: string;
  title: string;
  text: string;
  /** Animations to show, best first. */
  clips: string[];
  sky: "dawn" | "day" | "afternoon" | "dusk" | "night";
}

export interface DaySectionProps {
  heading: string;
  pack: PlayablePack;
  moments: DayMoment[];
}

export function DaySection({ heading, pack, moments }: DaySectionProps) {
  const [now, setNow] = useState(0);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    // It is whichever hour last passed the middle of the window. Worked out from where
    // things are, so jumping down the page lands on the right time of day too.
    const look = () => {
      const middle = window.innerHeight * 0.55;
      const items = [...(list.current?.children ?? [])];
      const passed = items.filter((item) => item.getBoundingClientRect().top < middle);
      setNow(Math.max(0, passed.length - 1));
    };
    look();
    window.addEventListener("scroll", look, { passive: true });
    window.addEventListener("resize", look);
    return () => {
      window.removeEventListener("scroll", look);
      window.removeEventListener("resize", look);
    };
  }, []);

  const moment = moments[now];
  const through = moments.length > 1 ? now / (moments.length - 1) : 0;

  return (
    <section aria-labelledby="day-heading" className="py-16 sm:py-24">
      <div className="mx-auto max-w-page px-gutter">
        <h2 id="day-heading" className="max-w-[14ch] text-title uppercase text-ink">
          {heading}
        </h2>

        <div className="mt-8 grid gap-x-14 lg:grid-cols-[1.1fr_1fr]">
          <div className="sticky top-0 z-10 self-start bg-page pt-4 pb-3 lg:top-[calc(50vh-16rem)]">
            <div
              aria-hidden="true"
              data-sky={moment.sky}
              className="sky panel relative h-68 overflow-hidden shadow-scene [--px:2] sm:h-[30rem] sm:[--px:3]"
            >
              {/* The sun crosses, and comes back as the moon. */}
              <span
                className="sky-light absolute size-12 sm:size-16"
                style={{
                  left: `${moment.sky === "night" ? 76 : 8 + through * 88}%`,
                  top: `${moment.sky === "night" ? 10 : 30 - Math.sin(through * Math.PI) * 25}%`,
                }}
              />
              <span className="sky-stars absolute inset-0" />
              {/* Whatever you are working on. It is put away at night. */}
              <span className="sky-window absolute end-[7%] top-[15%] h-[42%] w-[46%] border-3 border-ink bg-surface">
                <span className="flex h-5 items-center gap-1.5 border-b-3 border-ink bg-note px-2 sm:h-7">
                  <span className="size-2 bg-ink" />
                  <span className="size-2 bg-ink" />
                  <span className="size-2 bg-ink" />
                </span>
                <span className="block p-3 sm:p-4">
                  {["w-5/6", "w-2/3", "w-3/4", "w-1/2"].map((width) => (
                    <span key={width} className={`mb-2 block h-1.5 bg-surface-sunken sm:mb-3 sm:h-2 ${width}`} />
                  ))}
                </span>
              </span>
              <span className="sky-lamp absolute bottom-1/5 left-1/2 size-72 -translate-x-1/2 translate-y-1/4 sm:size-[26rem]" />

              <span className="absolute start-4 top-4 border-3 border-ink bg-surface px-2.5 py-0.5 text-small font-extrabold text-ink tabular">
                {moment.time}
              </span>

              <span className="checker absolute inset-x-0 bottom-0 h-1/5 border-t-3 border-ink bg-taupe" />
              <span
                className="absolute"
                style={{
                  left: "50%",
                  bottom: `calc(20% - var(--px) * ${pack.cell.h - pack.ground.y}px)`,
                  marginLeft: `calc(var(--px) * ${-pack.ground.x}px)`,
                }}
              >
                <SpritePlayer pack={pack} clip={pickClip(pack, moment.clips)} />
              </span>
            </div>
          </div>

          <ol ref={list} className="pb-[8vh]">
            {moments.map((item, index) => (
              <li
                key={item.time}
                className="flex min-h-[62vh] flex-col justify-center gap-3 py-8 lg:min-h-[70vh]"
              >
                <p className="flex items-center gap-3 text-lead font-extrabold text-ink tabular">
                  <span
                    className={`size-4 border-3 border-ink ${index === now ? "bg-gold" : "bg-surface"}`}
                    aria-hidden="true"
                  />
                  {item.time}
                </p>
                <h3 className="text-title text-ink">{item.title}</h3>
                <p className="max-w-[42ch] text-lead text-ink-muted">{item.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
