import type { CSSProperties } from "react";

import type { SceneClip } from "@/lib/scenes";
import { assetPath } from "@/lib/site-config";

/**
 * Plays one clip from a character's real atlas.
 *
 * This is the app's own technique in CSS: the atlas is a uniform grid, and the animation
 * steps from cell to cell with no interpolation, holding each for the time the pack's
 * manifest gives it. There is no script, no per-clip image file and nothing for an
 * author to prepare, so every character animates here.
 *
 * It stops for anyone who has asked for reduced motion (the first frame is the resting
 * style) and for anyone who presses the pause button in the header. Both rules are in
 * globals.css.
 *
 * Size comes from the `--px` custom property: how many CSS pixels one art pixel covers.
 * It must be a whole number, or pixel art turns to mush.
 */

export interface ClipSpriteProps {
  clip: SceneClip;
  /** What the character is doing. Pass "" inside something that already says so. */
  alt: string;
  className?: string;
  style?: CSSProperties;
}

function cellPosition(cell: number, columns: number, rows: number): string {
  const x = columns > 1 ? ((cell % columns) / (columns - 1)) * 100 : 0;
  const y = rows > 1 ? (Math.floor(cell / columns) / (rows - 1)) * 100 : 0;
  return `${+x.toFixed(4)}% ${+y.toFixed(4)}%`;
}

/** Builds the keyframes. Every value here was checked to be an integer by sync-packs. */
function keyframes({ sprite }: SceneClip): { css: string; totalMs: number } {
  const { columns, rows, frames, pingpong, key } = sprite;
  const order = pingpong ? [...frames, ...[...frames].reverse()] : frames;
  const totalMs = order.reduce((total, frame) => total + frame.ms, 0);

  const starts = order.map((_, index) =>
    order.slice(0, index).reduce((total, frame) => total + frame.ms, 0),
  );
  const steps = order.map(
    (frame, index) =>
      `${+((starts[index] / totalMs) * 100).toFixed(4)}%` +
      `{background-position:${cellPosition(frame.cell, columns, rows)}}`,
  );

  return { css: `@keyframes ${key}{${steps.join("")}}`, totalMs };
}

export function ClipSprite({ clip, alt, className = "", style }: ClipSpriteProps) {
  const { sprite, atlas, cell } = clip;
  const animated = sprite.frames.length > 1;
  const { css, totalMs } = keyframes(clip);

  return (
    <>
      {animated ? (
        // React moves this to the head and keeps one copy however often a clip is used.
        <style href={sprite.key} precedence="clips">
          {css}
        </style>
      ) : null}
      <span
        role={alt ? "img" : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        className={`clip pixelated block shrink-0 ${className}`}
        style={{
          width: `calc(var(--px, 1) * ${cell.w}px)`,
          height: `calc(var(--px, 1) * ${cell.h}px)`,
          backgroundImage: `url("${assetPath(atlas)}")`,
          backgroundSize: `${sprite.columns * 100}% ${sprite.rows * 100}%`,
          backgroundPosition: cellPosition(sprite.frames[0].cell, sprite.columns, sprite.rows),
          animation: animated ? `${sprite.key} ${totalMs}ms step-end infinite` : undefined,
          ...style,
        }}
      />
    </>
  );
}
