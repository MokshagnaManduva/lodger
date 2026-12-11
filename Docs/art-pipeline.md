# Art pipeline and pack authoring

The rules that must always hold are summarized in `CLAUDE.md` section 7. This document
is the full pipeline, its reasoning and the tool evaluations, moved here unchanged from
`CLAUDE.md` on 2026-12-11.

## The asset pipeline: raw art -> conforming pack

**Current workflow:** Klien is authored reproducibly by `animate_klien.py` from the
approved native body, with editable body/cane/emblem layers. The emblem uses the
owner-supplied sun reference and a five-color gold extension; runtime frames bake
both props into the body to keep toss timing synchronized. Built-in generated pose
studies from the earlier milestone are retained as references. PixelLab/Aseprite
steps below describe the original authoring proposal, not required tools for the
current pack. Generic `generate` now creates an incomplete directory/manifest scaffold;
`preview` renders static texture sheets. Neither implements the original motion-generation
or animated-preview proposal. Doctor and some proposed lint checks remain backlog items.
The original ~65-cell estimate is not a requirement.


### Start here: the reference art is not pixel art

`Packs/klien/reference/klien.png` is art direction, not assets. Measured — full numbers in
`Docs/reference-audit.md`:

- 100% opaque, no alpha channel at all
- **60,154 unique RGB values** (real pixel art: 8-64)
- mean horizontal same-colour run **1.42 px**; 77.1% of runs are a single pixel
- **no consistent pixel grid**: grid-period score 1.36 where 1.0 means "no grid"; best column
  period 23 but best row period 15

It is a continuous-tone render *imitating* pixel art. **No downsample recovers a clean sprite,
because no clean sprite was ever there.** Do not build a "sprite extractor". The art is
re-authored at native resolution with this file as reference.

The six cells also disagree with each other: head-to-body ratio ranges 0.443-0.514 (row 1 is a
bigger-headed chibi than row 0), the floating item's vertical anchor drifts ~8 points of figure
height (~8 px on a 96 px sprite), the item's own height varies 157-189 px, and the top-left
item is missing the leaf tips the other five have. **This is why anchors are authored per
frame and linted, not inferred.**

### Resolution policy

Native art is authored at **96 px body height in a 128x128 cell**, at 1x only, magnified by
the GPU with **nearest-neighbour at integer factors only** (1x, 2x, 3x). For pixel art, an
integer nearest-neighbour upscale is bit-identical to an authored @2x asset — so shipping @2x
quadruples memory for no visual gain. `stage.pixelPerfect: true` makes the engine snap window
origin and scale to whole logical pixels. Never allow a fractional scale.

128x128 is also a natively accepted canvas size for the generator in Stage 3, so nothing is
resampled anywhere in the chain.

### Stage 1 — Art bible (once per character)

Produce and commit to `Packs/<id>/reference/`:

- `palette.gpl` — the locked palette (target 24-32 colours + transparent), derived by
  median-cut from the reference and hand-corrected.
- `proportions.md` — canonical ratios, chosen from **one** reference cell and stated as
  absolutes at native resolution: total height, head height, shoulder width, ground line, hat
  top, eye line.
- `turnaround.aseprite` — front / three-quarter / side at native resolution.

For klien the canonical cell is **`r1c0`** (row 1, leftmost) — see
`Packs/klien/reference/proportions.md` for the measured absolutes and the reasoning.
It was chosen for **face readability at 96 px**, not for median proportions: at a 9.6:1
downscale the eyes get about 3 px, and this is the identity reference the generator's
"fixed head" setting copies onto every frame.

Run stage 1 with:

```bash
python3 Tools/packtool/packtool.py palette  Packs/klien/reference/klien.png --colors 26
python3 Tools/packtool/packtool.py pixelize Packs/klien/reference/klien.png --cell r1c0
```

### Stage 2 — The canonical sprite (the highest-value hour in the project)

Produce **one** finished Klien at native resolution: 96 px tall in a 128x128 cell,
palette-conformant, on-grid, transparent background. Everything downstream inherits its
identity, proportions and palette from this single image, so it is worth doing slowly.

Route: `packtool pixelize` the canonical reference cell into a tracing sketch — flood-fill the
near-white background to alpha with a **tolerance flood from the border, not a colour key**
(`#FFFFFF` is only 28.6% of that background), block-average, quantise to the locked palette,
snap to grid — then finish by hand in Aseprite. Sketches live in `reference/sketches/`, are
marked `DO NOT SHIP`, and are never referenced by a manifest.

### Stage 3 — Generate the motion frames (PixelLab, skeleton-driven)

Feed the Stage 2 sprite in as the **reference character**. For each motion clip, author the
skeleton keypoints per frame — this is animation *direction*: cheap, and it keeps the motion
under your control rather than the model's — and generate at **128x128**.

- Enable **"fixed head"**: it copies the reference head onto each generated frame. For a
  character whose whole identity is a top hat and a face, this is the setting that keeps 65
  cells on-model.
- Start with as few frames per generation as possible and iterate; the auto-estimated skeleton
  "isn't perfect and might require some touch ups."
- Use *rotation* for facing variants and *inpainting* for single-cell fixes.
- Script it via the `pixellab` Python SDK from `packtool generate` so runs are reproducible and
  prompts/skeletons are version-controlled. **Never hand-click 65 cells through a web UI** —
  you will not be able to regenerate them consistently later.

Generated frames land in `reference/generated/`. They are **inputs to Stage 4**, not assets.
Nothing generated ships without passing through Aseprite.

### Writing the animation prompt

Craft rules worth following whichever generator is used:

- **Inspect the source first.** Upscale the canonical sprite nearest-neighbour to about
  1024x1024 and look at it. Name only details that are actually visible - silhouette, hat,
  cape, cane, facing. Inventing detail the sprite does not have is what produces off-model
  frames.
- **One short paragraph of plain prose**, not a keyword list. Say what moves, how it moves,
  what stays stable, and how the props are used. "The gentleman in the black top hat rocks
  gently forward and back in a slow breathing idle, his cape settling behind him while the
  cane stays planted and his head remains level" beats "idle, breathing, 4 frames".
- **Leave an edge margin.** Generators crowd the canvas edge, and art touching the cell
  border tears when magnified or when a socket offsets it. `packtool build` warns about it.

**Why this tool.** The missing work is a walk cycle plus 65 frames that stay on-model.
Generating 65 independent images and hoping they match is the exact failure the reference sheet
already demonstrates across six cells. Skeleton-driven generation makes poses **specified
rather than sampled**. No local option does this: SDXL + a pixel-art LoRA reproduces the
reference's own failure mode (continuous tone, no grid) with no consistency mechanism beyond a
character LoRA trained on six images, and Flux only runs at Q4 on 16 GB. Retro Diffusion's
Aseprite extension (local, one-time cost, pixel-native model trained on consented art) is a
good optional assist for Stage 2 and for palette reduction, but it does no pose-driven
animation.

**SpriteCook was evaluated and is a credible alternative to PixelLab, not to `pixelize`.**
It is a cloud generation service driven over MCP (`npx spritecook-mcp setup`), so it sits at
Stage 3. `generate_character` plus `generate_character_animations` gives a guided character
workflow with `platformer` presets (`idle`, `walk`, `jump`, `run`, `attack`, `hurt`, `death`)
and `custom_animations` for anything else, and `generate_game_art` accepts a hex palette of
up to 64 colours - which would land frames already conformant to our locked 26. Its
independent conclusion matches ours exactly: generate one canonical asset, then animate that
same asset id per motion, never a fresh still per motion.

Two things keep PixelLab as the recommendation for now: `generate_character` is fixed at
**64x64**, which cannot produce our 128 cell (only the free-form `generate_game_art` reaches
128, and that forfeits the animation workflow), and PixelLab's skeleton keypoints make poses
**specified rather than described**, which is the whole reason it was chosen. PixelLab also
has a `Force colors` option, so palette enforcement is not a differentiator. Worth trialling
side by side on the walk cycle if PixelLab's skeleton estimates prove fiddly.

**SpriteCook does not improve `packtool pixelize`.** It has no pixelisation primitive to
borrow - it generates, it does not downsample reference art. Stage 2 stays as it is.

### Stage 4 — Finishing and anchors — the step no tool does

**The pipeline is editor-agnostic.** Any editor that can export a PNG frame strip works.
Recommended free option: **Pixelorama** (MIT, actively developed, frame tags, CLI `--json`).
Aseprite works too if you own it.

Per frame: conform to the locked palette, register the ground line, clean the silhouette, and
**place the anchors**.

The editor produces two things:

1. **A PNG frame strip** per clip group, frames left to right, uniform cell.
2. **`clips.json`** — clip names, loop mode, per-frame durations in ms. You are editing this
   by hand regardless, because durations are per-frame and are characterisation, not a rate.

Anchors come from `packtool anchors`, not from the editor.

```bash
python3 Tools/packtool/packtool.py anchors Packs/klien --strip body.png --cell 128
```

**Anchors are always authored, never inferred.** No generator places them, and inferring them
is precisely what produced the ~8 px item drift measured in the reference. Budget real time for
this; it is a large share of the 5-10 min per cell.

#### Why a purpose-built picker rather than Aseprite slices

Aseprite slice keys carry a per-frame `pivot`, which was the original plan. It was dropped for
four reasons, and the picker turned out to be better on the merits:

1. **The picker shows the anchor path across every frame at once, live, while you place them.**
   Aseprite cannot. Anchor drift is the specific defect measured in this reference art
   (`Docs/reference-audit.md`), so authoring against a visible trace attacks the real problem
   rather than catching it later in a linter.
2. **Editor-agnostic**, so pack authors need no paid tool. That matters more than a $20 gate,
   given that other people are expected to make packs.
3. **LibreSprite does not have slices.** It forked from the last GPLv2 commit of Aseprite in
   August 2016 and slices landed afterwards, so the obvious free Aseprite substitute cannot
   carry pivots at all.
4. It avoids known Aseprite export bugs — empty slice and tag metadata in tileset exports,
   slices emitted for non-tagged frames.

Aseprite slice import was proposed but is not implemented as an `--aseprite-json` option.
The current build reads PNG strips/atlases and per-texture JSON anchor files.

### Stage 5 — `packtool build`

```bash
packtool build Packs/klien --out Packs/klien.pack
```

1. Read the source manifest and PNG strips or existing grid atlases.
2. Report ground-line drift. The build does not automatically reposition artwork;
   intentional bobbing/jumping must remain authored.
3. Pack into **uniform-cell grid atlases** — no rotation, no trim. Uniform cells are a hard
   requirement: `contentsRect` animation assumes every frame occupies an identically sized
   sub-rect.
4. Inject per-frame anchors from authored `anchors/*.json` files.
5. Generate 1-bit alpha hit masks per frame (RLE).
6. Emit `pack.json`; validate against `Schema/pack.schema.json`.

### Stage 6 — proposed lint coverage and current limits

There is no standalone `lint` subcommand. Build/validate currently check references, schema
when jsonschema is installed, state reachability, capability requirements, quiescent policy,
anchor continuity, attachment margins and relevant atlas/asset constraints. Some findings
are warnings (including drift, margins and unreachable states). The list below is the original
broader target; generic palette/grid/proportion enforcement is not fully implemented.

- palette conformance — every pixel is in the declared palette
- off-grid pixels — art must sit on the native grid
- ground-line drift across frames of a clip
- **attachment margin** — a `float` whose `rest + maxOffset` exceeds a quarter of the
  cell is flagged, because the engine pads the window to avoid clipping it and
  compositing cost grows with the window's area
- **anchor continuity** — an anchor that jumps more than *N* px between adjacent frames is
  flagged. This is the specific defect present in the reference art: invisible in a contact
  sheet, glaring in motion, and the defect most likely to survive Stage 3 since a generator has
  no concept of an anchor at all.
- **proportion conformance** — head-height ratio within tolerance of the canonical sprite. The
  reference drifts 0.443->0.514 across six cells; a generator asked for 65 will drift at least
  as much unless something checks.
- every referenced clip / texture / sound / state exists; no atlas cell index out of range
- `initialState` resolves; no unreachable states; no dead-end states
- **quiescent-state discipline** — a `quiescent: true` state may not declare `next`,
  `duration`, or motion, and its clip must loop or be a single frame. This is Rule 2
  made mechanical, and it is the check most worth keeping honest.
- capability gating — sounds imply `audio`
- cell overflow (art touching the cell edge)
- atlas byte budget

### Stage 7 — `packtool preview`

`preview` renders a generic texture contact sheet so an author can inspect every frame without
launching the app. Animated clip sheets, anchor overlays, and an installed-pack `doctor` remain
future extensions; they are not promised by the current CLI.

### Historical initial art estimate

~65 unique cells: ~51 body (idle/sit, walk+turn, cursor reaction, grabbed/fall/land, sleep,
tip-hat), 7 cane, 4 dumpling, 3 face. At a 128x128 cell, 1x only, that is roughly one 1024x1024
atlas, ~4 MB decoded.

Absent from the reference entirely and requiring new art: a walk cycle, a drag/held pose, a
fall pose, sitting, sleeping, and **a cane separated from the body art** (recommended — it is
what makes the socket attachment path real and lets the cane swing during the walk).

---

## Adding a character pack

**As a user:** drop the folder in `~/Library/Application Support/Lodger/Packs/`, or use the
menu-bar item > *Add Character...*. Discovery refreshes when the menu opens and after imports;
there is no continuous directory watcher. Loader failures are listed in the menu.
Imports stage a copy before replacement and attempt backup restoration on move failure.
Runtime schema/assets, contained paths, ID replacement and rollback are implemented.
Actual import dialogs and crash recovery remain separate acceptance/implementation work.

**As an author:**

```
Packs/mycharacter/
  pack.json              # required, together with every referenced asset
  atlas/
    body.png             # uniform-cell grid, 1x, nearest-neighbour
    prop.png
  audio/step.wav
  preview.png
  LICENSE
  CREDITS.md
```

```bash
# available today
python3 Tools/packtool/packtool.py validate Packs/mycharacter
python3 Tools/packtool/packtool.py validate Packs/mycharacter --no-assets  # before art exists

# scaffold, inspect, validate, and build
python3 Tools/packtool/packtool.py generate Packs/mycharacter --id mycharacter
python3 Tools/packtool/packtool.py preview Packs/mycharacter
python3 Tools/packtool/packtool.py build Packs/mycharacter
```

The normative schema is `Schema/pack.schema.json`; `Docs/PACK_FORMAT.md` explains it.
Use `Tests/Fixtures/test.solidsquare` as a minimal working example. The current `generate`
scaffold needs required metadata, art, clips, parts and states before validation or use.
