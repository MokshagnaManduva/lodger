# Lodger

A macOS desktop companion: a small animated character that lives on screen, walks around,
reacts to the cursor, and idles quietly. The character is **not** part of this codebase —
it lives in a *character pack*, a folder of data. The engine renders packs and knows
nothing about any specific character.

If you are a future session reading this cold, read §1 and §2 before touching anything.
The two hard rules are there, and most bugs in this project will be violations of them.

**Status and backlog live in `STATUS.md` and nowhere else.** Read it before starting work
and update it when work lands. This file holds only what stays true between sessions.
§3 says where everything else is.

---

## 1. The two rules

### Rule 1 — The engine knows nothing about any character

If a string, number, filename, or behaviour specific to one character appears anywhere in
engine source, that is a bug, not a shortcut. This includes: sprite dimensions, frame
counts, animation names, state names beyond the fixed lifecycle set, attachment names,
colours, sound names, timing constants, "the dumpling", "the cane", "klien".

The reference character (`klien`) exists to prove the pack format. When something about him
cannot be expressed in a pack, **fix the format** — do not special-case the engine.

Test of the rule: delete every pack from disk. The engine must build, launch, and show an
empty state. Add a pack authored by someone whose art looks nothing like Klien — different
sprite size, no attachments, three states instead of fifteen — and it must run without a
recompile.

### Rule 2 — Idle cost is the top-priority feature

It outranks development speed and feature richness. This was stated explicitly by the
project owner: the app runs all day on battery, and idle cost should be as close to zero as
the platform allows.

Any always-running work — a timer, a poll, a display link, a redraw of unchanged pixels —
must be justified in a comment naming what it buys and why it cannot be event-driven.
"It was easier" is not a justification. §6 defines the budget and how to prove you are
inside it.

---

## 2. Architecture at a glance

```
+------------------------------------------------------------+
| App shell (AppKit, LSUIElement, .accessory activation)      |
|   - menu-bar item, native settings & pack manager            |
+------------------------------------------------------------+
| PetEngine                                                   |
|   PackLoader     manifest -> validated in-memory model      |
|   Stage          screens, edges, spaces, scale factors      |
|   Director       state machine: weighted next-state         |
|                  selection, guards, interrupts              |
|   Body           CALayer tree; one layer per part           |
|   Motion         locomotion + spring physics, display-link  |
|                  driven, only while not at rest             |
|   Input          global mouse monitor + alpha hit mask      |
|   Power          occlusion, sleep, low-power, battery       |
+------------------------------------------------------------+
| Character packs (data only - see Docs/PACK_FORMAT.md)       |
+------------------------------------------------------------+
```

**Stack: Swift + AppKit + Core Animation. Deployment target macOS 14.0.**
No SpriteKit, no Metal, no web view. The settings and pack-management UI uses native AppKit
controls so the Command Line Tools build remains independent of SwiftUI macro availability.

### Why — keep this reasoning, it is the whole design

- **Sprite animation runs in the render server, not in our process.** A
  `CAKeyframeAnimation` on `contentsRect` with `calculationMode = .discrete` steps a layer
  through atlas cells with no interpolation. Once the `CATransaction` commits, the
  animation is serialised to the render server and runs there — it keeps animating even
  with the app halted at a debugger breakpoint. **Install once, then be genuinely idle.**
  This is why AppKit + Core Animation beats SpriteKit (continuous render loop unless
  explicitly paused), raw Metal (we would own frame pacing — the thing we most want the
  system to own), and any web runtime.
- **A pack is inert data, never code.** Hardened Runtime — required for notarisation —
  blocks loading third-party signed code without `com.apple.security.cs.disable-library-validation`.
  Shipping executable packs means either weakening the app permanently or owning a script
  sandbox forever. It is also an efficiency rule: a pack that could run arbitrary
  predicates per frame could burn the battery, which contradicts Rule 2 as directly as it
  contradicts security.
- **We own hit-testing; we do not rely on the window server.** See §4.
- **No TCC prompts in the default configuration.** See §4.
- **Target distribution is a Developer ID-signed, notarized direct download — not Mac App Store.**
  Not sandboxed. This is what makes "installing a character means dropping in a folder"
  literally true: `~/Library/Application Support/Lodger/Packs/` is a real, openable,
  shareable directory. A sandboxed build would relocate packs into an opaque container and
  turn install into a security-scoped-bookmark import flow, undercutting Rule 1's whole
  point. Sparkle was the proposed automatic-update system; it is not integrated. The current
  updater reads an HTTPS feed and opens a browser download. Centralize pack I/O in `PackStore`
  so an App Store target stays possible without a rewrite. The current repository build
  is only ad-hoc signed; see `Docs/release.md` for the credentialed distribution path.

### Scope decisions already made

- **One pet, all displays.** Draggable between displays, correct per-display backing scale,
  handles hot-plug and reconfiguration. Multi-display is cheap now and painful to retrofit
  (it touches window management and coordinate conversion). Multi-pet is the
  reverse — easy to add later, and it would multiply the energy budget before we have
  proven it once.
- **Audio: plumbing in, silent by default.** Playback is disabled until opted in; the saved
  volume defaults to 0.4. Klien is intentionally silent and Norn has no sound assets.
  Audible playback and system mute/Do Not Disturb behavior still need verification before
  they become release promises.
- **App-level options add no timer.** Settings' General tab holds options that apply to any
  character: Show character (hidden means no pet exists), Opacity, Stay in place
  (`Director.allowsAutonomousWalking`), Calmer on battery (`Director.pace`, driven by the
  IOKit power-source notification) and Launch at login (`SMAppService`, behind the
  `LoginItem` seam). A new one must be event-driven too.
- **Window perching is out of the runtime.** It is a future idea only (`Docs/future-ideas.md`).
- **`orientFrames` was deliberately removed.** Do not reintroduce it.

---

## 3. Where everything is

```
CLAUDE.md          this file: rules, architecture, map
STATUS.md          current state, open work, ordered next steps — the only status file
README.md          short overview and commands
Engine/            Swift package
  Sources/LodgerEngine/     generic model, renderer, Director, motion, input, system events
  Sources/lodger/           AppKit shell, settings, preferences, manual update check
  Sources/lodger-selftest/  engine self-test runner (a SwiftPM target, so it lives here)
Packs/<id>/        a character: pack.json, atlas/, masks/, preview.png, LICENSE, CREDITS.md, README.md
  reference/       source art, drafts, galleries, verification notes — never shipped
Schema/pack.schema.json     the normative pack schema
Tools/packtool/    generic asset pipeline CLI and helpers
Tools/characters/  one reproducible builder per bundled character
Tests/
  packtool/        validator tests
  characters/      per-character art and Director checks
  release/         signing, packaging and update-feed checks
  AppChecks/       isolated Settings/import/controller checks
  Fixtures/        synthetic packs (test.solidsquare is the minimal working example)
Scripts/           bundling, release, schema embedding, separation check
Assets/Branding/   app icon
Docs/              see below
site/              the public website: a separate project with its own CLAUDE.md and
                   STATUS.md. It reads Docs/ and Packs/ at build time. Do not
                   edit it unless the owner asks: on `main` it deploys publicly.
```

| Document | Read it when |
|---|---|
| `Docs/PACK_FORMAT.md` | changing or authoring a pack; the format contract |
| `Docs/pack-installation.md` | touching import, validation limits or recovery |
| `Docs/engine-design.md` | touching windowing, input, scheduling or anything with an energy cost; holds the full reasoning and history behind §4, §6 and §8a |
| `Docs/energy-protocol.md` | measuring; recorded baselines and their caveats |
| `Docs/art-pipeline.md` | making or changing character art, or adding a character |
| `Docs/acceptance.md` | doing live desktop acceptance; what automated checks do and do not prove |
| `Docs/release.md` | signing, notarizing, updates, branding, licensing |
| `Docs/future-ideas.md` | deliberately deferred ideas |
| `Docs/reference-audit.md` | why the original Klien reference could not be extracted as sprites |
| `Docs/history/` | finished designs, plans and dated verification records; evidence, not instructions |

The website publishes `PACK_FORMAT.md`, `energy-protocol.md`, `reference-audit.md` and the
three PNGs in `Docs/`, and plays characters from each pack's manifest, atlas and preview.
Renaming any of those documents or images breaks the site build.

### Commands

```bash
make test              # validator and native-art acceptance checks
make engine-test       # engine checks (the runner reports the current total)
make app-test          # isolated Settings/import/controller checks
make klien-test        # Klien art and Director checks, including his controls
make norn-test         # Norn art and Director checks, including her controls
make separation        # engine/pack boundary check
make release-test      # signature, packaging-sequence and update-feed checks
make release-check     # builds the app and verifies the bundled packs
make klien-animations  # regenerate Klien's art, atlas, masks and gallery
make norn-animations   # regenerate Norn's runtime pack and clip preview
make looks             # render every selectable look of both characters to build/
make app               # local ad-hoc signed bundle
```

The full gate before a commit that touches code or packs:

```bash
make test && LODGER_TEST_PACKS=Packs/klien:Packs/Norn make engine-test \
  && make klien-test norn-test && make separation && make release-test
```

### Where new things go

- **A fact about the current state** → `STATUS.md`. Never restate status in another file.
- **A rule or decision that outlives the task** → this file, in the matching section.
- **Reasoning, measurements, procedures** → the one `Docs/` file for that subject.
- **A design or plan for work in progress** → `Docs/superpowers/specs/` and `plans/`.
  When the work lands, move both to `Docs/history/`.
- **A test** → `Tests/`, in the folder for what it tests. Engine checks go in the self-test target.
- **Anything about one character** → that character's `Packs/<id>/`, its builder in
  `Tools/characters/`, its checks in `Tests/characters/`. Never in `Engine/`, and nothing new
  in `Tools/packtool/` (a few helpers there still default to a bundled character's paths;
  see `STATUS.md`).
- **Build output and scratch files** → `build/` (ignored). Never the repository root.

**Keep character assets out of `Engine/` and character logic out of the reusable engine.**
`make separation` checks for asset files under `Engine/Sources` and for every reference
pack's name in engine and app source (it uses grep and find, so it cannot pass by failing
to run). The macOS CI workflow invokes it. If you need a fixture for tests, generate it
procedurally or put it in `Tests/Fixtures/` as an obviously synthetic pack (`test.solidsquare`).

Commit each tested step and push it. Work on a feature branch, not `main`.

---

## 4. Windowing and input

Full reasoning, the OS regressions that forced this design, and the Apple references are
in `Docs/engine-design.md`. Read it before "simplifying" any of the following.

- **Window:** one `NSPanel` per visible pet, `.nonactivatingPanel | .borderless`, sized to
  the sprite's cell plus attachment margin — **never a full-screen overlay**.
  `isOpaque = false`, clear background, `hasShadow = false`, `level = .floating`,
  `collectionBehavior = [.canJoinAllSpaces, .stationary, .fullScreenAuxiliary, .ignoresCycle]`.
  `.accessory` activation policy plus `LSUIElement = true`. Clicking the pet never steals focus.
- **Hit testing is ours.** The window is `ignoresMouseEvents = true` by default; the engine
  flips it to `false` only while the cursor is inside the character's opaque silhouette.
  A global mouse monitor sees movement over other apps; the pet-local point is looked up in
  the **1-bit alpha mask for the current frame** (built by `packtool`, O(1) per event); a
  local monitor or tracking area handles the exit.
- **Never rely on the window server routing clicks through transparent pixels.** It is
  undocumented and has regressed on Sonoma and on Tahoe 26.3 RC / 26.4 beta.
- **No TCC prompts.** Mouse-move monitoring needs no permission; the gate is on key events.
  **Never add `CGEventTap` or `IOHIDDeviceOpen`.**

---

## 5. Engine <-> pack boundary

**The pack owns:** art, atlas layout, cell size, frame durations, clip names, anchors,
attachment definitions and their physics constants, the state graph (states, weights, guards,
interrupts, transitions), sounds, personality knobs it wants exposed in Settings, its own
metadata and licence.

**The engine owns:** the *vocabulary*. Screen and display geometry, Spaces, backing scale,
the scheduler, the RNG, physics integration, hit testing, persistence, and **all decisions
about when to be idle**.

The critical asymmetry: **a pack states durations, never rates.** It can say "hold this frame
for 250 ms". It cannot say "wake me at 60 Hz". Scheduling is the engine's, because Rule 2 is
the engine's.

### The closed guard/event vocabulary

Packs reference these by name and parameter. There is **no expression language** — a
deliberate divergence from Shimeji, whose `Condition="#{mascot.environment...}"` attributes
are arbitrary evaluation loaded from untrusted folders.

Events: `clip.ended`, `state.timeout`, `pointer.enter`, `pointer.exit`, `pointer.click`,
`pointer.doubleClick`, `pointer.grab`, `pointer.release`, `pointer.near(px)`,
`pointer.idle(sec)`, `pointer.fast(pxPerSec)`, `edge.reached(edge)`, `physics.landed`,
`physics.settled`, `user.idle(sec)`, `system.wake`, `system.willSleep`, `display.changed`,
`space.changed`, `power.lowPowerMode(bool)`, `power.onBattery(bool)`, `app.occluded(bool)`,
`controls.changed` (format 2: the user just flipped a toggle; sent once, on that action only).
The four numeric thresholds may name a slider with `{"knob": name}` instead of a literal.

Guards: `random(p)`, `stateAge(op, sec)`, `pointerDistance(op, px)`, `pointerSide(left|right)`,
`onEdge(floor|wallLeft|wallRight|ceiling)`, `facing(left|right)`, `flag(name, bool)`,
`timeOfDay(from, to)`, `lowPower(bool)`, plus `all` / `any` / `not`. In format 2 a `flag`
must name a toggle the pack declares in `tuning`; the host supplies its value.

**Looks stay inert too.** `appearance` options are colour lookup tables. The engine
applies one when an atlas is decoded and at no other time (`Recolor.swift`): never per
frame and never touching alpha, so masks and anchors stay valid.

**Controls stay inert.** A pack declares sliders and toggles and references them by name
(`scaleBy`, `weightBy`, `{"knob": ...}`, `flag`). The engine multiplies, divides or
compares; it never learns a control's meaning and never evaluates one on a timer. Values
are read only when a state is entered, a timeout fires or an event arrives.

**Adding to these lists is an engine change with a format-version bump. That is correct and
intentional** — it is the seam that keeps packs inert. The current format is 2; format 1
packs still load.

---

## 6. Efficiency

Each rule below is stated in full, with the measurement that produced it, in
`Docs/engine-design.md`. Measured numbers and their caveats are in `Docs/energy-protocol.md`.

1. **A quiescent state installs no autonomous timer or physics display link.** Sprite
   animation stays in the render server. The one exception is input routing: a cursor over
   a changing silhouette needs frame-boundary deadlines, or a temporary display link for
   continuous walking/bobbing. These stop outside the panel or when paused.
2. All sprite animation is `CAKeyframeAnimation` on `contentsRect`,
   `calculationMode = .discrete`, committed once.
3. A physics display link exists **only** during falling or unsettled springs, and is
   invalidated the instant motion settles. Walking does not use one (rule 9). The only other
   display link is rule 1's temporary hover-routing link. Use
   `NSView.displayLink(target:selector:)`.
4. Any remaining timer gets `tolerance >= 10% of its interval`. Long idle waits use one
   coalesced dispatch timer with generous leeway.
5. The global mouse monitor is installed **only** while some reachable state's interrupts
   reference a pointer event, and removed otherwise.
6. Observe and react to occlusion, sleep/wake, screen changes, Low Power Mode and
   on-battery; collapse to static poses or scale liveliness down accordingly.
7. Atlases load lazily per page and evict after a configurable unused interval.
8. **Avoid polling:** use a notification or a known deadline. There are two sanctioned
   exceptions: the narrow continuous-hover routing work in rule 1, and `IdleWatcher`,
   because macOS has no "user went idle" notification. `IdleWatcher` sleeps for exactly the
   remaining interval instead of sampling.
9. **Never move the window from a per-frame tick.** Walking resolves the whole stretch up
   front, sizes the window once, and animates the `rig` layer (`Walk.swift`,
   `Pet.startWalkStretch`). Walking has no display link at all.
10. **AppKit accessors are not arithmetic.** `NSScreen.screens`, `visibleFrame` and
    `Calendar` belong in a cache invalidated by a notification, not in a per-frame path.
11. **Sound is the one feature that costs timers.** A clip's per-frame sounds are scheduled
    when the clip is installed: one wake per sound, only while audio is on.
12. **`send()` must stay cheap.** It returns immediately unless the current state lists an
    interrupt for that event. `pointer.near` and `pointer.fast` arrive on every mouse move.

**Headline targets** (full table in `Docs/engine-design.md`):

| Metric | Target |
|---|---|
| CPU seconds per idle hour | **< 7 s** (~0.19%), always a median of several runs |
| Timers in a quiescent state | **0** |
| CPU while walking | as low as the platform allows: render-server locomotion, no physics display link |
| Idle wake-ups, deep idle | **0/s** |

Never loosen a target without recording a measurement and a reason.

**Our own process looking idle is not enough.** Constant animation makes `WindowServer`
recompose every frame. So: measure `WindowServer` delta, not just our process; **stillness
is a feature** (durations in ms, ~4 fps breathing, a single static frame in deep idle); and
**a small window is cheap while a full-screen one is not**.

---

## 7. The asset pipeline

The full pipeline, its reasoning and the tool evaluations are in `Docs/art-pipeline.md`.
The rules that must hold whatever tool is used:

- Native art is **96 px body height in a 128x128 cell, 1x only**, magnified nearest-neighbour
  at **integer factors only**. Never a fractional scale, never an @2x atlas.
- **Uniform-cell grid atlases**: no rotation, no trim. `contentsRect` animation assumes
  every frame occupies an identically sized sub-rect.
- **Anchors are always authored, never inferred** (`packtool anchors`).
- A `quiescent: true` state may not declare `next`, `duration` or motion, and its clip must
  loop or be a single frame. This is Rule 2 made mechanical.
- Reference art, sketches and generated frames live under `Packs/<id>/reference/`, are never
  referenced by a manifest and never ship.
- Each bundled character is rebuilt reproducibly by its script in `Tools/characters/`.
  Do not hand-edit a generated atlas, mask or manifest.

---

## 8. Character packs

Characters are discovered in `~/Library/Application Support/Lodger/Packs/` and the app
bundle. Discovery refreshes when the menu opens and after imports; there is no directory
watcher. Invalid folders are named in the menu with their loading error. The runtime loader
enforces the embedded schema, semantic references, decoded assets and contained paths;
imports replace by ID (`Docs/pack-installation.md`). How to author and add a pack is in
`Docs/art-pipeline.md`; the contract is `Docs/PACK_FORMAT.md`.

## 8a. The bundled packs

`BUNDLED_PACKS` (Makefile / `Scripts/bundle.sh`) lists the characters shipped in the app.
`Scripts/bundle-pack.py` copies each by one rule (manifest, the files it references,
`LICENSE`, `CREDITS.md`) and refuses a pack whose licence is unsettled. The first listed
pack becomes the Info.plist `LodgerDefaultPack`, which is how the app picks a first-run
character without a pack ID in source. Three constraints keep this from destroying Rule 1:

1. **A bundled pack loads through the identical code path as a user-installed one.** No
   `if bundled`, no privileged shortcut, no assumption that it is valid. `PackStore` merges
   the two directories and nothing downstream knows which is which.
2. **A user pack shadows a bundled pack with the same id.**
3. **The zero-packs empty state stays supported and stays tested.** Strip the bundle's
   Packs directory and the app must still launch and show an empty state.

Because the app bundle carries character art, each bundled pack's licence is the app's
problem too — keep declared licences and credits accurate in release materials.

---

## 9. Things that are bugs, stated plainly

- A character name, dimension, or timing constant in `Engine/`.
- A timer running in a state marked `quiescent`.
- A poll where a notification exists.
- Enumerating windows outside a drag-drop interaction.
- A pack that can cause arbitrary evaluation.
- Relying on window-server alpha routing for click-through (§4).
- An @2x atlas in a pixel-art pack (§7).
- A non-uniform atlas cell (§7).
- Adding a TCC-gated API to the default build path (§4).
- Loosening an energy target without a recorded measurement and a reason (§6).
- Any code path that treats a bundled pack differently from an installed one (§8a).
- Status recorded anywhere other than `STATUS.md` (§3).

Section numbers 1 to 9 and 8a are referenced from code comments and other documents.
Keep them stable.
