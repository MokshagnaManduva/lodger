import type { PlayablePack } from "@/lib/pet/playable";
import { assetPath } from "@/lib/site-config";

/** Look id -> option id. A missing entry means the pack's default. */
export type LookSelection = Record<string, string>;

/** The atlas addresses as drawn. */
export function originalAtlases(pack: PlayablePack): string[] {
  return pack.atlases.map(assetPath);
}

function colourTable(pack: PlayablePack, selection: LookSelection): Map<number, number> {
  const table = new Map<number, number>();
  for (const look of pack.looks) {
    const option = look.options.find((o) => o.id === selection[look.id]);
    for (const [from, to] of Object.entries(option?.recolor ?? {})) {
      table.set(parseInt(from.slice(1), 16), parseInt(to.slice(1), 16));
    }
  }
  return table;
}

const cache = new Map<string, Promise<string[]>>();

function loadImage(address: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = address;
  return image.decode().then(() => image);
}

async function recolour(address: string, table: Map<number, number>): Promise<string> {
  const image = await loadImage(address);
  if (table.size === 0) return address;

  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d");
  if (!context) return address;

  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    const to = table.get((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
    // Alpha is never touched, so the outline stays exactly as drawn.
    if (to !== undefined && data[i + 3] > 0) {
      data[i] = to >> 16;
      data[i + 1] = (to >> 8) & 255;
      data[i + 2] = to & 255;
    }
  }
  context.putImageData(pixels, 0, 0);
  return canvas.toDataURL();
}

/**
 * The atlases in a chosen look, each decoded and ready to show.
 *
 * Done once per look and kept, the way the app recolours an atlas when it loads it.
 */
export function atlasesFor(pack: PlayablePack, selection: LookSelection): Promise<string[]> {
  const key = JSON.stringify([pack.slug, pack.looks.map((l) => selection[l.id] ?? "")]);
  let result = cache.get(key);
  if (!result) {
    const table = colourTable(pack, selection);
    result = Promise.all(originalAtlases(pack).map((a) => recolour(a, table)));
    // A failed load should be tried again next time, not remembered.
    result.catch(() => cache.delete(key));
    cache.set(key, result);
  }
  return result;
}
