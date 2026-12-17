/**
 * The site's one drawn mark: the sun emblem the character carries.
 *
 * It is the same sign three times over — the gold sun in the character's free hand, the
 * app icon, and this. Drawing it here rather than shipping the icon PNG keeps it crisp
 * at any size, lets it take its colour from the theme, and costs no request.
 *
 * WHY IT IS BUILT FROM SQUARES
 * The whole product is pixel art on an integer grid, and a smoothly-drawn sun beside a
 * character made of visible pixels would be the one element in the identity that came
 * from somewhere else. Every coordinate below is on a half-unit grid, so the rays step
 * the way the emblem's own rays step.
 *
 * Decorative wherever it sits beside the site's name, which is already a link to the
 * home page and already says "Lodger". A second announcement of the same thing is noise
 * in a screen reader, hence aria-hidden.
 */

export interface SunMarkProps {
  className?: string;
}

/** The eight rays, as [x, y] of each stepped block on the 16-unit grid. */
const rays: ReadonlyArray<readonly [number, number]> = [
  [7.25, 0.5],
  [7.25, 14],
  [0.5, 7.25],
  [14, 7.25],
  [2.6, 2.6],
  [11.9, 2.6],
  [2.6, 11.9],
  [11.9, 11.9],
];

export function SunMark({ className = "size-5" }: SunMarkProps) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true" focusable="false">
      {rays.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={1.5} height={1.5} fill="var(--color-gold)" />
      ))}

      {/* The face: a stepped octagon, which is what a circle is on a grid this coarse.
          One outline, so the charcoal edge reads as the drawn edge of the emblem rather
          than tracing seams between shapes. */}
      <path
        d="M5 4.25 H11 V5 H11.75 V11 H11 V11.75 H5 V11 H4.25 V5 H5 Z"
        fill="var(--color-gold-light)"
        stroke="var(--color-ink)"
        strokeWidth={0.7}
        strokeLinejoin="round"
      />
    </svg>
  );
}
