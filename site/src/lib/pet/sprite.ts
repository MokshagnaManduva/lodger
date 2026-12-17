import type { ClipSpriteData } from "@/lib/packs";
import type { PlayablePack } from "@/lib/pet/playable";

/** The `background-position` that shows one atlas cell. */
export function cellPosition(cell: number, columns: number, rows: number): string {
  const x = columns > 1 ? ((cell % columns) / (columns - 1)) * 100 : 0;
  const y = rows > 1 ? (Math.floor(cell / columns) / (rows - 1)) * 100 : 0;
  return `${+x.toFixed(4)}% ${+y.toFixed(4)}%`;
}

/** Frames in playing order, with a ping-pong clip's return leg written out. */
export function playOrder(clip: ClipSpriteData) {
  return clip.pingpong ? [...clip.frames, ...[...clip.frames].reverse()] : clip.frames;
}

export function clipMs(clip: ClipSpriteData): number {
  return playOrder(clip).reduce((total, frame) => total + frame.ms, 0);
}

/** Inline styles for an element showing the first frame of a clip. */
export function spriteStyle(pack: PlayablePack, clipName: string, atlases = pack.atlases) {
  const clip = pack.clips[clipName];
  return {
    width: `calc(var(--px, 1) * ${pack.cell.w}px)`,
    height: `calc(var(--px, 1) * ${pack.cell.h}px)`,
    backgroundImage: `url("${atlases[clip.atlas]}")`,
    backgroundSize: `${clip.columns * 100}% ${clip.rows * 100}%`,
    backgroundPosition: cellPosition(clip.frames[0].cell, clip.columns, clip.rows),
  };
}

/**
 * Shows a clip on an element and plays it, stepping between cells with no blending.
 *
 * The browser runs it from here: like the app, nothing on our side wakes per frame.
 */
export function playClip(
  element: HTMLElement,
  pack: PlayablePack,
  clipName: string,
  atlases: string[],
  options: { loop?: boolean; paused?: boolean } = {},
): Animation | null {
  const clip = pack.clips[clipName];
  element.getAnimations().forEach((animation) => animation.cancel());

  const style = spriteStyle(pack, clipName, atlases);
  // Reassigning an identical image makes some browsers drop a frame.
  if (element.style.backgroundImage !== style.backgroundImage) {
    element.style.backgroundImage = style.backgroundImage;
  }
  element.style.backgroundSize = style.backgroundSize;
  element.style.backgroundPosition = style.backgroundPosition;

  const order = playOrder(clip);
  if (order.length < 2) return null;

  const total = clipMs(clip);
  let elapsed = 0;
  const frames: Keyframe[] = order.map((frame) => {
    const keyframe = {
      offset: elapsed / total,
      easing: "step-end",
      backgroundPosition: cellPosition(frame.cell, clip.columns, clip.rows),
    };
    elapsed += frame.ms;
    return keyframe;
  });
  frames.push({ ...frames[frames.length - 1], offset: 1 });

  const animation = element.animate(frames, {
    duration: total,
    iterations: (options.loop ?? clip.loops) ? Infinity : 1,
    fill: "forwards",
  });
  if (options.paused) animation.pause();
  return animation;
}
