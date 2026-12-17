"use client";

import { useEffect, useRef } from "react";

import type { PlayablePack } from "@/lib/pet/playable";
import { cellPosition, playClip, spriteStyle } from "@/lib/pet/sprite";
import { useMotion } from "@/lib/pet/store";
import { useAtlases } from "@/lib/pet/useAtlases";

/** Shows one animation in the visitor's chosen look, or one frame of it. */

export interface SpritePlayerProps {
  pack: PlayablePack;
  clip: string;
  /** Plays once and then says so, instead of repeating. */
  onEnd?: () => void;
  /** Holds this frame instead of playing. */
  frame?: number;
  className?: string;
}

export function SpritePlayer({ pack, clip, onEnd, frame, className = "" }: SpritePlayerProps) {
  const element = useRef<HTMLSpanElement>(null);
  const atlases = useAtlases(pack);
  const moving = useMotion();
  const ended = useRef(onEnd);
  const once = Boolean(onEnd);

  useEffect(() => {
    ended.current = onEnd;
  }, [onEnd]);

  useEffect(() => {
    const node = element.current;
    if (!node || frame !== undefined) return;
    const animation = playClip(node, pack, clip, atlases, { loop: !once, paused: !moving });
    if (animation && once) animation.onfinish = () => ended.current?.();
    return () => animation?.cancel();
  }, [pack, clip, atlases, moving, once, frame]);

  const data = pack.clips[clip];
  const style = spriteStyle(pack, clip, atlases);
  if (frame !== undefined) {
    const cell = data.frames[Math.min(frame, data.frames.length - 1)].cell;
    style.backgroundPosition = cellPosition(cell, data.columns, data.rows);
  }

  return (
    <span
      ref={element}
      aria-hidden="true"
      className={`pixelated block shrink-0 ${className}`}
      style={style}
    />
  );
}
