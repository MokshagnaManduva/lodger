"use client";

import type { PlayablePack } from "@/lib/pet/playable";
import { chooseLook, useSite } from "@/lib/pet/store";

/** The colours a character comes in. A choice shows everywhere that character is. */
export function LookPicker({ pack, onPick }: { pack: PlayablePack; onPick?: () => void }) {
  const chosen = useSite().looks[pack.slug] ?? {};

  return (
    <div className="flex flex-col gap-4">
      {pack.looks.map((look) => {
        const current = chosen[look.id] ?? look.defaultOption;
        return (
          <fieldset key={look.id} className="min-w-0">
            <legend className="mb-2 text-small font-bold text-ink">{look.label}</legend>
            <div className="flex flex-wrap gap-3">
              {look.options.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={current === option.id}
                  onClick={() => {
                    chooseLook(pack.slug, look.id, option.id);
                    onPick?.();
                  }}
                  className="chip"
                >
                  <span
                    className="size-5 border-2 border-ink"
                    style={{ backgroundColor: option.swatch }}
                    aria-hidden="true"
                  />
                  {option.label}
                </button>
              ))}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
