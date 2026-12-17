/**
 * Builds the character gallery's data from the real pack manifests in `Packs/`.
 *
 * Runs automatically before every build (see `prebuild`), or on its own with
 * `npm run sync:packs`.
 *
 * The engine's first rule is that it knows nothing about any particular character —
 * everything comes from the pack's own data. This script holds the site to the same
 * rule: nothing about Klien is hardcoded here. Drop another pack into `Packs/` and it
 * appears in the gallery with no changes to the site.
 *
 * Only display-safe fields are projected into the output. Atlases are copied so the
 * site can play a character from its real art; hit masks are runtime-only and unread.
 */

import { readFile, writeFile, mkdir, rm, copyFile, readdir, access } from "node:fs/promises";
import { join, dirname, resolve, relative, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const siteRoot = join(scriptDir, "..");
const repoRoot = join(siteRoot, "..");
const packsSource = join(repoRoot, "Packs");
const dataDestination = join(siteRoot, "src", "content");
const imageDestination = join(siteRoot, "public", "packs");

/**
 * ---------------------------------------------------------------------------
 * Treating the manifest as hostile input
 * ---------------------------------------------------------------------------
 *
 * A pack is a folder from the internet. The application is explicit that packs are
 * inert, untrusted data, and this script must hold the same line: it reads strings out
 * of `pack.json` and uses them to build file paths, which is exactly the shape of a
 * path-traversal bug.
 *
 * Both of these were live and were confirmed by building a hostile pack:
 *
 *   "preview": "../../../../../../etc/hosts"   copied /etc/hosts into the published
 *                                              site as preview.png — arbitrary file
 *                                              read, published to the public web
 *
 *   "id": "../../../evil"                      created a directory outside site/,
 *                                              in the repository root — arbitrary
 *                                              write on whatever machine builds
 *
 * On a CI runner building an untrusted contribution, the first one exfiltrates any
 * file the build can read. Hence the two checks below.
 *
 * The patterns match `Schema/pack.schema.json`, which already constrains these fields.
 * The schema is enforced by the pack validator, not by this script, so re-checking
 * here is the difference between "the format says it cannot happen" and "it cannot
 * happen". `resolveWithin` is the belt to the pattern's braces: it is the check that
 * still holds if a pattern is ever loosened.
 */

/** Reverse-DNS identifier, from the schema's `identity.id` pattern. */
const PACK_ID_PATTERN = /^[a-z0-9]+(\.[a-z0-9-]+)+$/;

/** Relative path with no leading slash and no `..`, from the schema's `relPath`. */
const RELATIVE_PATH_PATTERN = /^(?!\/)(?!.*\.\.)[A-Za-z0-9_./-]+$/;

/**
 * Resolves `untrustedRelativePath` against `baseDirectory` and refuses to escape it.
 *
 * Returns the absolute path, or throws naming the offending value. Checked with
 * `path.relative` after resolution rather than by inspecting the string, so symlink-free
 * traversal cannot slip through by spelling `..` differently.
 */
function resolveWithin(baseDirectory, untrustedRelativePath, fieldName, packPath) {
  if (
    typeof untrustedRelativePath !== "string" ||
    untrustedRelativePath.length === 0 ||
    isAbsolute(untrustedRelativePath) ||
    !RELATIVE_PATH_PATTERN.test(untrustedRelativePath)
  ) {
    throw new Error(
      `sync-packs: ${packPath} has an unsafe ${fieldName}: ` +
        `${JSON.stringify(untrustedRelativePath)}. It must be a relative path with no ` +
        `".." segments (see Schema/pack.schema.json).`,
    );
  }

  const base = resolve(baseDirectory);
  const target = resolve(base, untrustedRelativePath);
  const difference = relative(base, target);

  if (difference.startsWith("..") || isAbsolute(difference)) {
    throw new Error(
      `sync-packs: ${packPath} has a ${fieldName} that escapes its directory: ` +
        `${JSON.stringify(untrustedRelativePath)}.`,
    );
  }

  return target;
}

/** Rejects an id that is not a plain reverse-DNS name, since it becomes a path and a URL. */
function assertSafePackId(id, packPath) {
  if (typeof id !== "string" || !PACK_ID_PATTERN.test(id)) {
    throw new Error(
      `sync-packs: ${packPath} has an unsafe identity.id: ${JSON.stringify(id)}. ` +
        `It must be a reverse-DNS name such as "com.example.mycharacter" ` +
        `(see Schema/pack.schema.json). The id is used as a directory name and a URL.`,
    );
  }
}

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

/** Total run time of a clip, from its own per-frame durations. */
function clipDurationMs(clip, defaultFrameMs) {
  return clip.frames.reduce((total, frame) => total + (frame.ms ?? defaultFrameMs), 0);
}

/**
 * Reduces a manifest to the fields the website displays.
 *
 * Deliberately explicit rather than a spread: a pack manifest is a file from an
 * untrusted folder, and this is the boundary where we decide what reaches a page.
 */
function toPackSummary(manifest, directoryName, packIndex) {
  const identity = manifest.identity ?? {};
  const stage = manifest.stage ?? {};
  const clips = manifest.clips ?? {};
  const states = manifest.states ?? {};
  const textures = manifest.textures ?? {};

  const textureNames = Object.keys(textures);
  const defaultFrameMs = stage.defaultFrameMs ?? 250;

  const clipList = Object.entries(clips).map(([name, clip], index) => ({
    name,
    frameCount: clip.frames?.length ?? 0,
    durationMs: clipDurationMs(clip, defaultFrameMs),
    loop: clip.loop ?? "none",
    sprite: toSprite(
      clip,
      textureNames,
      textures,
      defaultFrameMs,
      `clip-${packIndex}-${index}`,
    ),
  }));

  const cellCount = Object.values(textures).reduce(
    (total, texture) => total + (texture.columns ?? 0) * (texture.rows ?? 0),
    0,
  );

  return {
    directoryName,
    id: identity.id ?? directoryName,
    // The id with its dots replaced. Next reads a last path segment with a dot in it as
    // a file name: prefetching fails and every click becomes a full page load.
    slug: String(identity.id ?? directoryName).replaceAll(".", "-"),
    name: identity.name ?? directoryName,
    version: identity.version ?? null,
    author: identity.author ?? null,
    // Displayed verbatim as a statement from the manifest. The site does not interpret
    // it or claim anything beyond it.
    license: identity.license ?? null,
    description: identity.description ?? null,
    homepage: identity.homepage ?? null,

    formatVersion: manifest.format ?? null,
    engineMin: manifest.engineMin ?? null,
    // Read live every build. This field has already changed once during development,
    // so a remembered value would be wrong.
    requires: manifest.requires ?? [],

    cell: stage.cell ?? null,
    /** Where the feet are inside the cell, so the site can stand the art on a floor. */
    ground: stage.ground ?? null,
    bodyHeight: stage.bodyHeight ?? null,
    defaultScale: stage.defaultScale ?? null,
    artFacing: stage.artFacing === "right" ? "right" : "left",
    scaleSteps: stage.scaleSteps ?? [],

    initialState: manifest.initialState ?? null,
    stateNames: Object.keys(states),
    clips: clipList,

    tuning: Object.entries(manifest.tuning ?? {}).map(([key, knob]) => ({
      key,
      label: knob.label ?? key,
      description: knob.description ?? null,
      unit: knob.unit ?? null,
      isToggle: knob.type === "toggle",
      min: knob.min ?? null,
      max: knob.max ?? null,
      defaultValue: knob.default ?? null,
    })),

    looks: toLooks(manifest.appearance ?? []),
    brain: toBrain(manifest),

    stats: {
      cellCount,
      clipCount: clipList.length,
      stateCount: Object.keys(states).length,
      partCount: (manifest.parts ?? []).length,
      soundCount: Object.keys(manifest.sounds ?? {}).length,
      capabilityCount: (manifest.requires ?? []).length,
    },

    // Filled in by copyPackImagery once we know what is actually on disk.
    previewImage: null,
    atlases: [],
  };
}

const isHexColour = (value) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);

/**
 * The looks a character offers, with the colour maps that make them.
 *
 * The site recolours the atlas in the visitor's browser exactly as the app does when it
 * loads one: a lookup table over the art's own colours, alpha untouched.
 */
function toLooks(appearance) {
  return appearance.map((choice) => {
    const options = (choice.options ?? []).map((option) => ({
      id: String(option.id),
      label: String(option.label ?? option.id),
      recolor: Object.fromEntries(
        Object.entries(option.recolor ?? {})
          .filter(([from, to]) => isHexColour(from) && isHexColour(to))
          .map(([from, to]) => [from.toLowerCase(), to.toLowerCase()]),
      ),
    }));

    // One colour stands for each option on its button: whichever of the art's colours
    // the options change most vividly.
    const chroma = (hex) => {
      const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
      return Math.max(...rgb) - Math.min(...rgb);
    };
    const score = (key) =>
      options.reduce((total, option) => total + chroma(option.recolor[key] ?? key), 0);
    const keys = [...new Set(options.flatMap((option) => Object.keys(option.recolor)))];
    const shown = keys.sort((a, b) => score(b) - score(a))[0] ?? "#808080";

    return {
      id: String(choice.id),
      label: String(choice.label ?? choice.id),
      defaultOption: String(choice.default),
      options: options.map((option) => ({
        ...option,
        swatch: option.recolor[shown] ?? shown,
      })),
    };
  });
}

/**
 * The behaviour graph, for the playable character.
 *
 * Copied field by field. It is inert data that a fixed interpreter reads
 * (src/lib/pet/engine.ts); nothing in it can be executed, there or here.
 */
function toBrain(manifest) {
  const states = manifest.states ?? {};
  const edge = (e) => ({
    state: e.state,
    ...(e.weight === undefined ? {} : { weight: e.weight }),
    ...(e.weightBy === undefined ? {} : { weightBy: e.weightBy }),
    ...(e.on === undefined ? {} : { on: e.on }),
    ...(e.when === undefined ? {} : { when: e.when }),
  });
  const tuning = Object.entries(manifest.tuning ?? {});

  return {
    initialState: manifest.initialState,
    states: Object.fromEntries(
      Object.entries(states).map(([name, state]) => [
        name,
        {
          clip: state.clip,
          motion: typeof state.motion === "object" ? state.motion : null,
          facing: state.facing ?? "keep",
          quiescent: state.quiescent === true,
          duration: state.duration ?? null,
          next: (state.next ?? []).map(edge),
          interrupts: (state.interrupts ?? []).map(edge),
        },
      ]),
    ),
    knobs: Object.fromEntries(
      tuning.filter(([, k]) => k.type !== "toggle").map(([name, k]) => [name, k.default]),
    ),
    flags: Object.fromEntries(
      tuning.filter(([, k]) => k.type === "toggle").map(([name, k]) => [name, k.default]),
    ),
  };
}

/** True for a whole number within `min`..`max`. Manifest numbers reach a stylesheet. */
function isCount(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

/**
 * Describes one clip as atlas cells and durations, or null if it cannot be shown.
 *
 * The site plays a character the way the app does: from the pack's own atlas, with the
 * pack's own per-frame durations. Every pack has both, so every pack animates here with
 * nothing extra to author. Only integers leave this function, because they end up in a
 * generated stylesheet.
 */
function toSprite(clip, textureNames, textures, defaultFrameMs, key) {
  const texture = textures[clip.texture];
  const atlas = textureNames.indexOf(clip.texture);
  if (!texture || atlas < 0) return null;

  const { columns, rows } = texture;
  if (!isCount(columns, 1, 256) || !isCount(rows, 1, 256)) return null;

  const frames = (clip.frames ?? []).map((frame) => ({
    cell: frame.cell,
    ms: frame.ms ?? defaultFrameMs,
  }));
  const valid =
    frames.length > 0 &&
    frames.length <= 1024 &&
    frames.every((f) => isCount(f.cell, 0, columns * rows - 1) && isCount(f.ms, 1, 600000));
  if (!valid) return null;

  return { key, atlas, columns, rows, frames, pingpong: clip.loop === "pingpong" };
}

/**
 * Copies a pack's imagery into public/packs/<id>/ and records what was found.
 *
 * Components must never guess whether an image exists — a missing file in a static
 * export is a broken image on a live page, not a build error. So existence is resolved
 * here, at build time, and written into the data.
 */
async function copyPackImagery(summary, packDirectory, manifest, manifestPath) {
  // summary.id was validated by assertSafePackId before we got here, so it is a plain
  // reverse-DNS name; resolveWithin re-checks that the directory really lands inside
  // public/packs rather than trusting that.
  const destination = resolveWithin(
    imageDestination,
    summary.id,
    "identity.id",
    manifestPath,
  );
  await mkdir(destination, { recursive: true });

  const previewName = manifest.identity?.preview;
  if (previewName) {
    // The manifest chooses this filename, so it must not be able to point outside the
    // pack. Without this, "../../../etc/hosts" is copied into the published site.
    const previewSource = resolveWithin(
      packDirectory,
      previewName,
      "identity.preview",
      manifestPath,
    );
    if (await exists(previewSource)) {
      await copyFile(previewSource, join(destination, "preview.png"));
      summary.previewImage = `/packs/${summary.id}/preview.png`;
    }
  }

  // Atlases are renumbered rather than copied under the manifest's own names, so no
  // untrusted string becomes a filename here.
  const textures = Object.values(manifest.textures ?? {});
  for (const [index, texture] of textures.entries()) {
    const source = resolveWithin(packDirectory, texture.file, "texture file", manifestPath);
    if (!(await exists(source))) {
      throw new Error(`sync-packs: ${manifestPath} names an atlas that is missing: ${source}`);
    }
    await copyFile(source, join(destination, `atlas-${index}.png`));
    summary.atlases.push(`/packs/${summary.id}/atlas-${index}.png`);
  }
}

async function syncPacks() {
  await mkdir(dataDestination, { recursive: true });
  await rm(imageDestination, { recursive: true, force: true });
  await mkdir(imageDestination, { recursive: true });

  if (!(await exists(packsSource))) {
    throw new Error(`sync-packs: no Packs directory at ${packsSource}`);
  }

  const entries = await readdir(packsSource, { withFileTypes: true });
  const summaries = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;

    const packDirectory = join(packsSource, entry.name);
    const manifestPath = join(packDirectory, "pack.json");
    if (!(await exists(manifestPath))) continue;

    let manifest;
    try {
      manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    } catch (error) {
      // Loud, with the path. A silently empty gallery is the failure worth preventing.
      throw new Error(`sync-packs: could not parse ${manifestPath}: ${error.message}`);
    }

    const summary = toPackSummary(manifest, entry.name, summaries.length);
    // Refuse the pack before any of its strings are used to build a path.
    assertSafePackId(summary.id, manifestPath);
    if (summaries.some((other) => other.slug === summary.slug)) {
      throw new Error(`sync-packs: two packs would share the address /packs/${summary.slug}/`);
    }
    await copyPackImagery(summary, packDirectory, manifest, manifestPath);
    summaries.push(summary);

    console.log(
      `sync-packs: ${summary.name} (${summary.id}) — ` +
        `${summary.stats.clipCount} clips, ${summary.atlases.length} atlas(es)`,
    );
  }

  summaries.sort((a, b) => a.name.localeCompare(b.name));

  await writeFile(
    join(dataDestination, "packs.json"),
    `${JSON.stringify(summaries, null, 2)}\n`,
    "utf8",
  );

  console.log(`sync-packs: ${summaries.length} pack(s) synced.`);
}

syncPacks().catch((error) => {
  console.error(`sync-packs failed: ${error.message}`);
  process.exit(1);
});
