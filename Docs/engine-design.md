# Engine design: windowing, input, efficiency and bundling

`CLAUDE.md` states the rules (its sections 4, 6 and 8a). This document holds the full
reasoning, the measurements and the history behind them, moved here unchanged on
2026-12-11. When a rule changes, change both files in the same commit.

## Windowing, input, and why it is done this unusual way

**Window:** one `NSPanel` per visible pet, `.nonactivatingPanel | .borderless`, sized to the
sprite's cell plus attachment margin — **never a full-screen overlay**. `isOpaque = false`,
clear background, `hasShadow = false`, `level = .floating`, and
`collectionBehavior = [.canJoinAllSpaces, .stationary, .fullScreenAuxiliary, .ignoresCycle]`.
`NSApp.setActivationPolicy(.accessory)` plus `LSUIElement = true` keep it out of the Dock and
the app switcher. Non-activating means clicking the pet never steals focus from the user's
editor.

**Hit testing — read this before "simplifying" it.** The window is
`ignoresMouseEvents = true` **by default**, and the engine flips it to `false` only while the
cursor is inside the character's opaque silhouette.

The obvious alternative — a transparent window relying on the window server to route clicks
through transparent pixels — is undocumented and has regressed at least twice: on Sonoma
(transparent windows stop passing clicks after repeated `setNeedsDisplay:`, never answered by
Apple) and on Tahoe 26.3 RC (*"mouse events are intercepted by the entire transparent window
rather than only the opaque regions"*, and separately all borderless windows becoming
unclickable). Fixed in the 26.3 public release, reported as returning in 26.4 beta. An app
that runs all day on an auto-updating OS cannot depend on that.

So:

1. `NSEvent.addGlobalMonitorForEvents(matching: [.mouseMoved, .leftMouseDragged])` fires
   while the cursor is over *other* apps.
2. Transform to pet-local coordinates; look up the **1-bit alpha mask for the current
   frame** (built by `packtool`, RLE in memory). O(1) per event.
3. Inside the silhouette -> `ignoresMouseEvents = false`. A **local** monitor / tracking area
   handles the exit, because global monitors never see events aimed at our own app.

This also gives correct hit testing for the free-floating attachment, which is a separate
layer at a physics-driven offset and would defeat any rect-based scheme.

**No TCC prompts.** Apple's *Monitoring Events* guide: a global monitor *"may only monitor
key events if accessibility is enabled or if the application is trusted for accessibility."*
The gate is on **key** events. Mouse-move monitoring needs no permission. Input Monitoring
and Accessibility apply to `CGEventTap` and `IOHIDDeviceOpen`.

**Never add `CGEventTap` or `IOHIDDeviceOpen`.** Those APIs are unnecessary for the
current interaction model and would introduce avoidable permission prompts.

---

## Efficiency: the budget and how to prove you are meeting it

### Engine rules that make the numbers achievable

1. **A quiescent state installs no autonomous timer or physics display link.**
   Sprite animation remains in the render server. Input-routing exception (2026-09-22):
   a cursor over a changing silhouette requires frame-boundary deadlines, or a temporary
   display link for continuous walking/bobbing. These stop outside the panel or when paused;
   stable body/overlay pixels schedule no deadline. Measure hover cost separately from idle.
2. All sprite animation is `CAKeyframeAnimation` on `contentsRect`,
   `calculationMode = .discrete`, committed once.
3. A display link exists **only** during locomotion or unsettled physics, and is invalidated
   the instant motion settles. Use `NSView.displayLink(target:selector:)` (macOS 14+) — it
   tracks the correct display, adapts to refresh rate, and auto-suspends when the view is
   off-display.
4. Any remaining timer gets `tolerance >= 10% of its interval`. Apple: *"A general guideline
   is to set the tolerance to at least 10 percent of the interval for a repeating timer"* and
   *"even a small amount of tolerance has a significant positive impact."* Long idle waits use
   one coalesced dispatch timer with generous leeway.
5. The global mouse monitor is installed **only** while some reachable state's interrupts
   reference a pointer event, and removed otherwise.
6. Observe and react: `NSApplication.didChangeOcclusionState` (covered -> stop animating),
   `NSWorkspace.willSleepNotification` / `didWakeNotification`, `NSScreen` changes,
   `ProcessInfo.isLowPowerModeEnabled` (`NSProcessInfoPowerStateDidChange`) -> collapse to
   static poses, and on-battery -> scale the pack's `liveliness` knob down.
7. Atlases load lazily per page and evict after a configurable unused interval.
8. Avoid polling: use a notification or a known deadline. The narrow continuous-hover
   exception in rule 1 exists because input is already targeted when AppKit monitors see it.
   **`IdleWatcher` is another exception**, because macOS
   has no "the user went idle" notification. It does not sample: it asks how long the
   system has already been idle, sleeps for exactly the remainder, and re-asks on waking.
   With a 300-second threshold that is at most one wake every five minutes while the
   machine is in use, and none once the pet is asleep.
9. **Never move the window from a per-frame tick.** A window move costs ~340-450 us
   once the deferred Core Animation commit is counted — 6x the cost of `setFrameOrigin`
   alone. Walking instead resolves the whole stretch up front, sizes the window once,
   and animates the `rig` layer across it (`Walk.swift`, `Pet.startWalkStretch`). That
   took walking from 4.5% of a core to 0.10% and removed the display link entirely.
   The display link now exists only for falling and unsettled springs.
10. **AppKit accessors are not arithmetic.** `NSScreen.screens` and `visibleFrame` cost
    ~38 us and were being read every tick. Anything of that shape belongs in a cache
    invalidated by a notification, not in a per-frame path. `Calendar` is the same shape
    and is read from the guard context, so it is cached for 20 seconds.
11. **Sound is the one feature that costs timers.** Sprite frames advance in the render
    server, so the app cannot know when a frame appears without asking, and asking every
    frame is the poll Rule 2 forbids. A clip's per-frame sounds are therefore *scheduled*
    when the clip is installed — one wake per sound, not per frame, and only while audio
    is on and the clip actually has any. Audio is off by default. State-level `sound`
    fires once on entry and costs nothing.
12. **`send()` must stay cheap.** `pointer.near` and `pointer.fast` arrive on *every*
    mouse-move event, so `send` returns immediately unless the current state actually
    lists an interrupt for that event. Building a guard context unconditionally cost
    0.88% of a core against 0.13% — a 6.6x regression, from one missing guard.

### Targets

| Metric | Target | Status |
|---|---|---|
| CPU seconds per idle hour | **< 7 s** (~0.19%) | **MET — median ~1.2-1.4 s/hr** on the synthetic no-behaviour fixture; **5.6-6.3 s/hr** on the real Klien idle pack (breathing clip + float attachment), see `Packs/klien/reference/idle-v2/verification.md`. Raised from the original 2 s target because a pack with actual animation and a spring-driven attachment costs more than the empty fixture the 2 s figure was measured on, and short single soaks are noisy at this magnitude anyway (see `Docs/energy-protocol.md`); always take a median. |
| Timers in a quiescent state | **0** | **MET — scheduler live-timer count drops to 0 and stays there** |
| Pointer hit test | cheap enough to own | **MET — 21 ns/event; 0.009 s/hr at 120 events/s** |
| CPU while walking | as low as the platform allows | **MET — 0.10% of one core** (from 4.5%) via render-server locomotion, with **no display link at all**. Verified by `SIGSTOP`: the pet keeps walking with the process frozen. |
| Animation is render-server resident | app does no per-frame work | **VERIFIED** — frames keep advancing under `SIGSTOP`; see `Docs/energy-protocol.md` |
| Idle wake-ups, deep idle | **0/s** | not yet measured (needs `sudo timerfires`); zero by construction |
| Idle wake-ups, breathing idle | <= 1/s | not yet measured |
| `WindowServer` CPU delta, breathing idle | < 0.3% | **not measurable yet** — its own idle baseline drifts +/-2 points on a busy machine |
| Resident memory, one pack | < 40 MB | *estimate* |
| Activity Monitor Energy Impact, idle | < 0.1 | not yet measured |
| Package power delta vs. app killed, idle | < 10 mW | *estimate* |

Measured numbers and their caveats live in `Docs/energy-protocol.md`. Never loosen a target
without recording a measurement and a reason.

**Read the measured numbers honestly.** They were taken on a synthetic 24x24 pack with no
behaviour, no physics and no input monitor, and total CPU per run was 17-38 ms over 105 s -
small enough that run-to-run variance dominates. The finding that matters is not the absolute
value but that a running animation and a static frame cost the same, which is what
render-server residency predicts.

### The honest counterweight

Render-server-resident animation means *our process* does no per-frame work. It does not mean
the *system* does none: constant animation makes `WindowServer` recompose every frame. Most
naive pet apps look innocent in their own Activity Monitor row while inflating `WindowServer`.

Consequences, all of which shape the design: **measure `WindowServer` delta, not just our own
process**; **stillness is a feature** (frame durations in ms, ~4 fps breathing, dropping to a
single static frame with no animation installed at all in deep idle); and **a small window is
cheap while a full-screen one is not**.

### The measurement protocol

Run against a **release** build, on battery, display awake, no other user activity.

```bash
# 1. CPU seconds consumed over a 1-hour idle soak (the single most honest number)
PID=$(pgrep -x Lodger)
ps -o time= -p $PID          # note value; wait 3600s; note again; subtract

# 2. Wake-ups. Also watch WindowServer.
sudo powermetrics --samplers tasks --show-process-wakeups \
     --show-process-energy -i 5000 -n 12

# 3. System-wide power delta: run with app, then killed, compare
sudo powermetrics --samplers cpu_power,gpu_power -i 1000 -n 60

# 4. Memory
footprint -p $PID

# 5. Timer forensics when a wake-up count is unexplained
sudo timerfires -p $PID
```

Also: Activity Monitor -> Energy tab -> View > Column > **Idle Wake Ups**. Apple documents
this as "how many times per second a timer fired, averaged over the sample interval."

`make energy-check` is a planned release gate, not an existing command. Current
measurements use `make soak` and the Klien verification script. The menu Diagnostics
submenu (hold Option while opening the menu) samples state, scheduler timers, display-link status and window enumerations
when opened; there is no option-click HUD. A quiescent state must have no scheduler timer.

---

## The bundled default pack

Klien and Norn ship inside the app bundle so that Lodger is never empty on first run.
`BUNDLED_PACKS` (Makefile / `Scripts/bundle.sh`) lists them; `Scripts/bundle-pack.py`
copies each by one rule (manifest, the files it references, `LICENSE`, `CREDITS.md`) and
refuses a pack whose licence is unsettled. The first listed pack becomes the Info.plist
`LodgerDefaultPack`, which is how the app picks a first-run character without a pack ID
in source.

```
Lodger.app/Contents/Resources/Packs/klien/     read-only
Lodger.app/Contents/Resources/Packs/Norn/      read-only
~/Library/Application Support/Lodger/Packs/    user-installed, writable
```

Three constraints keep this from quietly destroying Rule 1:

1. **The bundled pack loads through the identical code path as a user-installed one.**
   No `if bundled`, no privileged shortcut, no assumption that it is valid. It is discovered,
   decoded and checked for referenced files exactly like a folder someone dropped in yesterday. Runtime schema/capability/asset validation is enforced.
   `PackStore` merges the two directories and nothing downstream knows which is which.
2. **A user pack shadows a bundled pack with the same id.** That is how someone replaces Klien
   with their own edit of him without touching the app bundle.
3. **The zero-packs empty state stays supported and stays tested.** Strip the bundle's Packs
   directory and the app must still launch and show an empty state. This is the Rule 1 test,
   and pack authors will hit it.

A test asserts (1) by loading the bundled pack through `PackStore` and diffing the resulting
model against the same pack loaded from a temporary directory. They must be identical.

Because the app bundle now carries character art, the bundled pack's license becomes the
app's problem too — keep the pack's declared license and credits accurate in release materials.
