import { ClipSprite } from "@/components/ui/ClipSprite";
import { formatDuration, type PackSummary } from "@/lib/packs";
import { packClip } from "@/lib/scenes";

/**
 * Every animation a character has, playing at twice its drawn size.
 *
 * In the app most of these play once and in context; here they repeat so they can be
 * seen. The name, frame count and length are text, so nothing depends on the motion.
 */

export interface ClipPreviewGridProps {
  pack: PackSummary;
}

export function ClipPreviewGrid({ pack }: ClipPreviewGridProps) {
  return (
    <ul className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
      {pack.clips.map((clip) => {
        const scene = packClip(pack, clip.name);
        const name = clip.name.replace(/_/g, " ");

        return (
          <li key={clip.name} className="panel flex flex-col">
            <div className="flex justify-center overflow-hidden border-b-3 border-ink bg-surface-sunken [--px:2]">
              {scene ? (
                <ClipSprite clip={scene} alt={`${pack.name}: the ${name} animation`} />
              ) : (
                <span className="grid h-64 place-items-center p-4 text-center text-small text-ink-muted">
                  This animation cannot be shown here
                </span>
              )}
            </div>

            <div className="flex flex-col gap-0.5 p-4">
              <h3 className="text-small font-extrabold text-ink first-letter:uppercase">
                {name}
              </h3>
              <p className="text-micro text-ink-muted">
                {clip.frameCount} {clip.frameCount === 1 ? "frame" : "frames"},{" "}
                {formatDuration(clip.durationMs)},{" "}
                {clip.loop === "none" ? "plays once" : "repeats"}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
