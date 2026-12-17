"use client";

import { updateSite, useMotion } from "@/lib/pet/store";

/**
 * Stops and starts every character on the site.
 *
 * Anything that moves by itself for more than five seconds needs a way to stop it (WCAG
 * 2.2.2). It starts stopped for anyone whose system asks for less motion, and they can
 * still press play. The choice is forgotten when the tab closes: the site stores nothing.
 */
export function MotionToggle() {
  const moving = useMotion();

  return (
    <button
      type="button"
      onClick={() => updateSite({ motion: moving ? "off" : "on" })}
      className="chip"
    >
      {moving ? "Pause characters" : "Play characters"}
    </button>
  );
}
