"use client";

import { LivePet } from "@/components/pet/LivePet";
import { updateSite, useMotion, useSite } from "@/lib/pet/store";

/**
 * A character the visitor has let out.
 *
 * It lives in the root layout, so it stays along the bottom of the window from page to
 * page, as the app's does along the bottom of a screen. It falls from wherever it was
 * standing. Only its body can be clicked; everything else on the page works through it.
 */
export function LoosePet() {
  const { loose } = useSite();
  const moving = useMotion();
  if (!loose) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 [--px:1] sm:[--px:2]">
      <LivePet
        key={loose.pack.slug}
        pack={loose.pack}
        start={{
          across: loose.x / document.documentElement.clientWidth,
          up: moving ? Math.max(0, window.innerHeight - loose.y) : 0,
        }}
      />
      <button
        type="button"
        onClick={() => updateSite({ loose: null })}
        className="chip pointer-events-auto absolute end-4 bottom-4"
      >
        Call {loose.pack.name} back
      </button>
    </div>
  );
}
