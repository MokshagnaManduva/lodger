import type { ClipSpriteData, PackBrain, PackLook, PackSummary } from "@/lib/packs";

/** The part of a pack a browser needs to bring its character to life. */
export interface PlayablePack {
  slug: string;
  name: string;
  description: string | null;
  cell: { w: number; h: number };
  ground: { x: number; y: number };
  artFacing: "left" | "right";
  atlases: string[];
  clips: Record<string, ClipSpriteData & { loops: boolean }>;
  brain: PackBrain;
  looks: PackLook[];
}

/** Null when any clip could not be read, since a state might need the missing one. */
export function toPlayable(pack: PackSummary): PlayablePack | null {
  if (!pack.cell || !pack.ground) return null;

  const clips: PlayablePack["clips"] = {};
  for (const clip of pack.clips) {
    if (!clip.sprite) return null;
    clips[clip.name] = { ...clip.sprite, loops: clip.loop !== "none" };
  }

  return {
    slug: pack.slug,
    name: pack.name,
    description: pack.description,
    cell: pack.cell,
    ground: pack.ground,
    artFacing: pack.artFacing,
    atlases: pack.atlases,
    clips,
    brain: pack.brain,
    looks: pack.looks,
  };
}

/** The first of `preferred` this character has, or whatever it has first. */
export function pickClip(pack: PlayablePack, preferred: string[]): string {
  return preferred.find((name) => pack.clips[name]) ?? Object.keys(pack.clips)[0];
}
