import { useEffect, useState } from "react";

import type { PlayablePack } from "@/lib/pet/playable";
import { atlasesFor, originalAtlases } from "@/lib/pet/recolor";
import { useSite } from "@/lib/pet/store";

const noLook = {};

/**
 * A character's atlases in the look the visitor chose.
 *
 * While a new look is being made the current one stays up, so nothing blinks.
 */
export function useAtlases(pack: PlayablePack): string[] {
  const selection = useSite().looks[pack.slug] ?? noLook;
  const [ready, setReady] = useState<{ slug: string; atlases: string[] } | null>(null);

  useEffect(() => {
    let current = true;
    atlasesFor(pack, selection).then(
      (atlases) => {
        if (current) setReady({ slug: pack.slug, atlases });
      },
      () => {}, // the art as drawn is still showing
    );
    return () => {
      current = false;
    };
  }, [pack, selection]);

  return ready?.slug === pack.slug ? ready.atlases : originalAtlases(pack);
}
