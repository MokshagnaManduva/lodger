import type { ClipSpriteData, PackSummary } from "@/lib/packs";

/** Everything needed to draw one clip standing on a floor. */
export interface SceneClip {
  sprite: ClipSpriteData;
  /** Path under /packs/ of the atlas this clip is drawn from. */
  atlas: string;
  cell: { w: number; h: number };
  /** Where the feet are inside the cell, in the art's own pixels. */
  ground: { x: number; y: number };
  artFacing: "left" | "right";
  packName: string;
}

/** One named clip of one pack, or null if it has none by that name. */
export function packClip(pack: PackSummary, clipName: string): SceneClip | null {
  const sprite = pack.clips.find((clip) => clip.name === clipName)?.sprite;
  const atlas = sprite ? pack.atlases[sprite.atlas] : undefined;
  if (!sprite || !atlas || !pack.cell) return null;

  return {
    sprite,
    atlas,
    cell: pack.cell,
    ground: pack.ground ?? { x: pack.cell.w / 2, y: pack.cell.h },
    artFacing: pack.artFacing,
    packName: pack.name,
  };
}

/**
 * Finds a clip to star in a landing-page illustration.
 *
 * WHY THIS IS A LOOKUP AND NOT A PATH
 * The landing page illustrates the product with whichever character is actually in the
 * repository, rather than naming one. The application's first rule is that the engine
 * knows nothing about any particular character; this is the website keeping the same
 * promise. Returns null when nothing matches, and every scene renders a labelled
 * placeholder in that case, so the zero-pack state stays supported.
 *
 * `preferred` is tried in order, so a scene can ask for "walking, or failing that, any
 * standing pose" without knowing what any given pack chose to call its animations.
 */
export function findSceneClip(
  packs: PackSummary[],
  preferred: string[],
): SceneClip | null {
  for (const clipName of preferred) {
    for (const pack of packs) {
      const clip = packClip(pack, clipName);
      if (clip) return clip;
    }
  }

  return null;
}
