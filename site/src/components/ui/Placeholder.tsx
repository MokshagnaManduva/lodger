/**
 * A visibly-marked stand-in for artwork that does not exist yet.
 *
 * Every art slot on the site uses this, so `grep -r "<Placeholder" src/` is a complete
 * list of what is still waiting on the designer. It reserves the correct aspect ratio,
 * so dropping in real art of the intended shape will not reflow the page.
 *
 * It is meant to look unfinished. Do not restyle it to look like a finished element —
 * an art slot that blends in is one nobody remembers to fill.
 */

export interface PlaceholderProps {
  /** What belongs here, e.g. "Klien waving on a desktop". Shown on the placeholder. */
  label: string;
  /** Intended width in pixels, used for the aspect ratio. */
  width: number;
  /** Intended height in pixels, used for the aspect ratio. */
  height: number;
  /** Optional extra guidance for whoever supplies the art. */
  note?: string;
  className?: string;
}

export function Placeholder({
  label,
  width,
  height,
  note,
  className = "",
}: PlaceholderProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-2 border-3 border-dashed border-ink bg-note p-6 text-center ${className}`}
      style={{ aspectRatio: `${width} / ${height}` }}
      // Announced to assistive technology as a region so a screen-reader user is told
      // this is a gap, not a decorative box they are missing out on.
      role="img"
      aria-label={`Placeholder for artwork: ${label}`}
    >
      <span className="text-micro font-bold text-ink-muted">
        Artwork to come
      </span>
      <span className="text-small font-medium text-ink">{label}</span>
      <span className="font-mono text-micro text-ink-muted">
        {width} × {height}
      </span>
      {note ? <span className="max-w-xs text-micro text-ink-muted">{note}</span> : null}
    </div>
  );
}
