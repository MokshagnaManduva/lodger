"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

import { PagePet } from "@/lib/pet/engine";
import type { PlayablePack } from "@/lib/pet/playable";
import { spriteStyle } from "@/lib/pet/sprite";
import { useMotion } from "@/lib/pet/store";
import { useAtlases } from "@/lib/pet/useAtlases";

/**
 * A character that lives on the bottom edge of whatever contains it.
 *
 * Put it in a positioned element that sets `--px`, the number of screen pixels per art
 * pixel. It can be clicked, picked up and dropped with a mouse or a finger, and answers
 * Enter from the keyboard. See lib/pet/engine.ts for how it behaves.
 */

export interface LivePetProps {
  pack: PlayablePack;
  /** Where its feet start: how far across (0 to 1) and how many pixels up. */
  start?: { across: number; up: number };
  /** Told what it is doing, by the pack's own name for it. */
  onState?: (state: string) => void;
  /** Filled with the running character, so the parent can ask where it is. */
  petRef?: RefObject<PagePet | null>;
}

const readScale = (element: HTMLElement) =>
  Number(getComputedStyle(element).getPropertyValue("--px")) || 1;

export function LivePet({ pack, start, onState, petRef }: LivePetProps) {
  const host = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const flip = useRef<HTMLDivElement>(null);
  const sprite = useRef<HTMLSpanElement>(null);
  const pet = useRef<PagePet | null>(null);
  const latest = useRef({ start, onState });

  const moving = useMotion();
  const atlases = useAtlases(pack);
  const [firstAtlases] = useState(atlases);

  useEffect(() => {
    latest.current.onState = onState;
  }, [onState]);

  // The character itself. One per pack; everything else below adjusts it.
  useEffect(() => {
    const box = host.current;
    if (!box || !root.current || !flip.current || !sprite.current) return;

    const { across, up } = latest.current.start ?? { across: 0.5, up: 0 };
    root.current.style.left = "0";
    root.current.classList.remove("pet-wait");

    const made = new PagePet(
      pack,
      { root: root.current, flip: flip.current, sprite: sprite.current },
      {
        atlases: firstAtlases,
        scale: readScale(box),
        width: box.clientWidth,
        start: { x: across * box.clientWidth, y: up },
        onState: (state) => latest.current.onState?.(state),
      },
    );
    pet.current = made;
    if (petRef) petRef.current = made;

    const resizer = new ResizeObserver(() => made.resize(box.clientWidth, readScale(box)));
    resizer.observe(box);

    const move = (event: PointerEvent) => made.pointerMoved(event.clientX, event.clientY);
    const release = () => made.released();
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);

    return () => {
      resizer.disconnect();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      made.destroy();
      pet.current = null;
      if (petRef) petRef.current = null;
    };
  }, [pack, petRef, firstAtlases]);

  useEffect(() => {
    pet.current?.setAtlases(atlases);
  }, [atlases, pack]);

  // Alive only while there is someone to see it.
  useEffect(() => {
    const box = host.current;
    const made = pet.current;
    if (!box || !made) return;
    let onScreen = true;
    const decide = () => {
      if (moving && onScreen && !document.hidden) made.run();
      else made.pause();
      if (!moving) made.stand();
    };
    const watcher = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
        decide();
      },
      { rootMargin: "300px 0px 100px" },
    );
    watcher.observe(box);
    document.addEventListener("visibilitychange", decide);
    decide();
    return () => {
      watcher.disconnect();
      document.removeEventListener("visibilitychange", decide);
    };
  }, [moving, pack]);

  const px = (value: number) => `calc(var(--px) * ${value}px)`;

  return (
    <div ref={host} className="absolute inset-x-0 bottom-0 h-px">
      <div
        ref={root}
        className="pet-wait absolute bottom-0 size-0"
        style={{ left: `${(start?.across ?? 0.5) * 100}%` }}
      >
        <div ref={flip} className="absolute">
          <span
            ref={sprite}
            aria-hidden="true"
            className="pixelated pointer-events-none absolute block"
            style={{
              ...spriteStyle(
                pack,
                pack.brain.states[pack.brain.initialState].clip,
                firstAtlases,
              ),
              left: px(-pack.ground.x),
              top: px(-pack.ground.y),
            }}
          />
          {/* The part that can be picked up: the body, not the empty cell around it. */}
          <button
            type="button"
            aria-label={`Say hello to ${pack.name}`}
            className="pet-body absolute"
            style={{ left: px(-32), top: px(-98), width: px(64), height: px(98) }}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              event.preventDefault();
              pet.current?.pressed(event.clientX, event.clientY);
            }}
            onPointerEnter={() => pet.current?.pointerEntered()}
            onPointerLeave={() => pet.current?.pointerLeft()}
            onClick={(event) => {
              // A mouse click was already handled on release. This one is the keyboard.
              if (event.detail === 0) pet.current?.clicked();
            }}
          />
        </div>
      </div>
    </div>
  );
}
