# Acceptance

What has been built, what the automated checks do and do not prove, and what still has
to be confirmed with real desktop input. Part 1 covers Settings, imports and the desktop
session checklist; Part 2 covers the pointer and interaction groups. Open items are
summarized in [STATUS.md](../STATUS.md); this document holds the detail.

Both parts were separate documents until 2026-12-11 and are joined here unchanged apart
from heading levels and links. Dated passages are records of that date.

## Part 1 — Settings, imports and desktop acceptance

Updated 2026-09-30. Settings/import implementation has advanced; live desktop
acceptance is still open. Energy certification is deferred at the owner's request.

### Implemented locally

- Character selection with a static pack preview and metadata.
- Allowed integer sizes, per-character persistence, and reset of size/personality defaults.
- Position preservation during resize, character switching, reset and active-pack replacement.
  Placement is clamped to the selected display's valid bounds when necessary.
- Volume and sound controls. Personality sliders show knobs referenced by state
  duration `scaleBy`; changes apply to subsequent state-duration calculations.
  Klien's unused `sleepAfter` declaration is not shown as a functioning control.
- Add/reveal actions in Settings and the menu; removal of installed packs to Trash.
  Bundled/development source folders are protected. Removing an override exposes the
  underlying source/bundled pack, or selects another character when necessary.
- Failed imports and imports of unrelated characters preserve the running pet.
  A successful replacement of the active ID reloads it and preserves its position.
- Settings refreshes on pack/user changes. The Settings controller is created on
  demand; no background refresh timer was added.
- Preview reads recheck path containment through `PackStore`.

Reset applies to the selected character's size and personality values. Sound and
volume are global preferences and are not reset by this action. Restarting an active
character for resize/reset/replacement restarts its action at its initial state.

### Behaviour controls — 2026-11-15

Settings now shows, per character, a checkbox for each toggle and a slider with a
formatted readout for each slider the pack declares and uses, under the pack's group
headings. Changes apply to the running character without restarting it and are saved
per character; Reset restores them with size. Klien exposes nine controls and Norn five.

The 55 app checks cover defaults on first activation, live application to the same
running pet, persistence across controllers and switching, reset, rejection of a value
of the wrong kind, the `controls.changed` round trip, the rendered control set and the
configured first-run character. They do not exercise real mouse input on the controls;
add these to the next desktop session:

- Drag each Klien slider to 0% and 200% and watch a few minutes of behaviour.
- Set Klien's "Sleep after" to 1 min and confirm he sleeps after a minute idle.
- Switch Norn's "Wanders on her own" on and off; she should react at once both ways.
- Confirm tooltips, group headings, readouts and scrolling in light and dark mode.

### Tabbed Settings and app-level options — 2026-11-15

Settings is now Character / Behaviour / General. The 76 app checks cover: the three
tabs with and without packs, per-control and whole-behaviour reset, opacity clamping
and application, Stay in place and Calmer on battery reaching the running character
and the next one, hide/show keeping selection and position across a relaunch, launch
at login through a test double (success, refusal, unavailable), and About credits.

Add to the next desktop session:

- Hide and show from both the menu and Settings; quit and relaunch while hidden.
- Opacity at 30% and 100%; confirm clicks and drags still land on the silhouette.
- Stay in place with each character for several minutes; drag still works.
- Calmer on battery: unplug, and confirm activity changes arrive about half as often.
- Launch at login from the built app; confirm it appears in System Settings and that
  removing it there is reflected when Settings is reopened.

### Appearance — 2026-11-15

The Appearance tab offers each look a character declares. The app checks cover the
default look, recreation in place with the chosen look, the recoloured preview,
persistence across switching, fallback when a saved look no longer exists, both resets,
and two characters sharing a display name in the picker. Add to the next desktop
session: choose every look for both characters and watch a walk, a grab and a fall in
each; confirm clicks still land exactly on the silhouette.

### Running pet and app shell — 2026-12-17

`LivePetChecks.swift` now covers, with a whole `Pet`: grabbing mid-walk and after a walk,
picking up during an action that ignores it, click jitter, edges and landings a pack does not
handle, turning about the feet, speed at each size, uncovering mid-walk, and display changes.
Add to the next desktop session:

- Right-click the character: the menu opens, focus stays in the app behind, and clicks on
  transparent pixels still pass through afterwards.
- Drag immediately after a walk, during a hat tip, and from a screen corner.
- Resize and hide the Dock; the character should stay on the visible floor.
- In Settings: Command-W, Command-M, and reopening in the same place. Check for Updates and
  About should come to the front.
- Hide Others from another app should leave the character on screen.

### Recorded automated evidence

The September 30 run passed **30/30 app checks**, **306/306 generic engine checks**,
and `make test` (pack validation and both character artwork suites). The app checks
use isolated preferences and a temporary installation directory. Removal tests inject
an operation that moves fixtures to a temporary recovery folder; they verify lifecycle
and preservation without exercising Finder's actual Trash operation.

Covered: applied/saved scales, switching, a fresh controller reading persisted values,
invalid saved scales, reset, volume bounds, personality persistence, invalid imports,
duplicate batches, active/unrelated imports, preserved installed bytes, protected source
packs, removal fallback, and construction of Settings with and without packs.

A fresh controller is not a full process relaunch. Constructing/rendering Settings
is not proof that its native controls, scroll view, file picker or alerts work through
real desktop input. The offscreen render was inspected, and a final scroll-origin
adjustment followed the 30-check run. Rerun the checks and rebuild the bundle before
acceptance. No final bundle acceptance was recorded before the session was interrupted.

```sh
make app-test
LODGER_TEST_PACKS=Packs/klien:Packs/Norn make engine-test
make test
make app
```

The previously recorded **308/308** result includes both working packs on September 22.
That count is historical; the confirmed September 30 default run was 306 generic checks.

### Next desktop session

Use an isolated installation directory and preferences for imports/removal. The
app host supports `LODGER_PROFILE_DIRECTORY=/absolute/path/to/profile`, or a
`LodgerVerificationProfile` plist entry in a separate acceptance bundle. The profile
uses its own `Packs/` subdirectory and a UserDefaults suite based on the profile's
last path component; choose a unique profile name. Production bundles omit the entry.
The locally prepared `build/acceptance/Lodger Acceptance.app` predates the final edits
and must be refreshed before use.

1. Rebuild and launch the final acceptance bundle. Confirm Settings layout, previews,
   selector updates, scrolling, and the zero-pack state.
2. Change each pack's size; switch away/back, quit/relaunch, and check persistence.
   Resize near edges and on mixed-scale displays; confirm position and reachability.
3. Exercise sound/volume and referenced personality sliders; reset one character
   and verify that the other character's preferences are preserved. Audible playback
   requires a validated audio-capable fixture; Klien and Norn are silent.
4. Use Add Character to install a valid folder, replace the active ID, and import
   an unrelated ID. Try invalid artwork/manifests, duplicate IDs, and a mixed-success
   batch; confirm notices, retained bytes, and that failures do not restart the pet.
5. Remove an installed override through the actual Trash UI; verify fallback and
   recoverability. Confirm bundled/source packs cannot be removed.
6. Complete pointer acceptance (Part 2 below): opaque/transparent delivery,
   both facings, stationary-cursor silhouette changes, no stolen keyboard focus,
   nearby/far fast movement, and press/drag/release ownership.

Computer-use approval review rejected opening “Lodger Acceptance” twice, reporting
only “Computer Use was not approved to use Lodger Acceptance”. The owner offered to
enable access, but no successful access or live UI acceptance was recorded. Updated
filesystem permissions do not by themselves establish computer-use app approval.
Do not sign off cross-application pointer routing from app-scoped synthetic clicks;
use actual desktop pointer actions and observe both the pet and the underlying app.

Record the build, pack versions, displays, observed results and defects. After these
checks, proceed through the remaining drag/fall/walk/system-event groups and resume
[energy verification](energy-protocol.md) when the owner schedules a quiet battery run.

---

## Part 2 — Interaction verification workflow

Agreed order, 2026-09-16. Work through each group, fix observed defects, record
repeatable checks and distinguish automated evidence from real desktop testing.
Do not mark a group complete solely because its animation gallery looks correct.

Current review (2026-09-30): 30 app checks cover Settings/import controller behavior,
but native controls, actual import/Trash dialogs, full process relaunch and cross-application
pointer delivery remain open. See Part 1 above. Computer-use
access to the isolated acceptance app was rejected; no new desktop sign-off was recorded.
Follow the current
[status checklist](../STATUS.md) for product work alongside the groups below.

The stationary-cursor implementation was corrected on 2026-09-22. Discrete silhouette
changes schedule a routing-only deadline; continuously moving geometry uses a temporary
hover display link. Neither runs with the cursor outside the panel, and stable body/overlay
pixels schedule no frame wake. Shared Core Animation time handles pause/resume and
ping-pong clips. Controlled OS-level click-through/focus acceptance remains open.

| Order | Group | Acceptance | Status |
|---|---|---|---|
| 1 | Pointer and clicks | Correct opaque/transparent targeting in both directions; approach/watch/click/fast reactions; no stolen focus | Code corrections implemented and automated checks pass; real desktop routing/focus sign-off remains open |
| 2 | Grab and drag | Grab from idle/walk/sit/toss without a position jump; preserve grab point; stop previous action; no click also firing | Pending; click-on-release prerequisite implemented in Group 1 |
| 3 | Release, fall and land | Release from multiple heights; smooth descent; correct floor; one landing; natural recovery | Fixed and desktop-verified 2026-09-18 (60 Hz falling-only display link); display-link-stops/cost measurement still open, see below |
| 4 | Walking and interruption | Both directions, edges, turn/resume; mid-step grab keeps visible position | Pending |
| 5 | Pose transitions and emblem | Sit/stand/hat tip/toss transitions; interrupted actions leave valid held-emblem poses | Art and Director checks exist; full interaction review pending |
| 6 | Displays and recovery | Mixed scales, cross-display dragging, display removal/rearrangement; pet always reachable | Pending |
| 7 | Idle and system events | Inactivity, sleep/wake, low power, occlusion; no unwanted timers/link | Pending |

After these groups stabilize, run the normal-behavior and whole-system energy
milestone from [the consolidated backlog](../STATUS.md). Record newly reported defects in the
earliest group whose prerequisites allow a reliable fix.

### Group 1 — findings and implemented corrections

- Mirrored art was tested against unmirrored alpha pixels. Hit targets now carry
  effective mirroring and reflected offsets, including counter-mirrored parts.
- Distance and side used the full walk-wide host window. They now use the moving
  character cell, independently of the transparent travel corridor.
- Startup installed monitoring before layers/callbacks existed. Installation now
  follows setup; state/facing changes refresh routing without recursively
  emitting pointer events. The panel explicitly accepts local mouse-move events.
- High-frequency events repeatedly reset the velocity baseline before the minimum
  interval. The estimator now accumulates short intervals and rejects a stale
  sample after a pause. No polling or extra timer was introduced.
- Approaching Klien entered watching, which ignored clicks. Watching now accepts
  click/fast reactions. Fast reactions require a pointer within 60 screen points
  of the character cell, preventing distant screen motion from startling him.
- Pointer-following states update facing when the cursor changes sides. Pointer
  side/facing are also supplied to guard evaluation.
- Pressing the mouse used to fire a click before drag intent was known. Clicks
  now fire on release only if no drag occurred; double-click count is preserved.
  The nonactivating view accepts first mouse without requesting key/main status.

#### Stationary-cursor correction — 2026-09-22

- Routing refreshes have no pointer-behavior callback: they do not reset idle time,
  synthesize velocity or recursively trigger enter/exit/near reactions.
- Frame deadlines skip unchanged opacity and stop at the end of finite clips. Socket
  anchors follow the body's clock even when their sprite clip has a different duration.
- Continuous hover tracking covers render-server walking and floating attachment motion;
  existing physics ticks also refresh routing when the window moves under a still cursor.
- Walking hit geometry uses the current presentation position, not the destination.
- A local left press retains capture through drag/up. A press already targeted to another
  app is never captured or replayed. No event tap, event reposting or new permission is used.
- Stop, pause, cursor exit and static geometry cancel the relevant routing work. Weak display
  link ownership prevents the temporary hover tracker from retaining an abandoned pet.

The local suite passed **308/308 checks** including both working packs; the ad-hoc app
bundle rebuilt successfully and pack/art/separation checks passed. The automated suite
covers fixed-cursor opacity changes with actual scheduled callbacks and
`NSPanel.ignoresMouseEvents`, unequal durations, finite/loop/ping-pong timing, unchanged
pixels, drag ownership, pause/resume, exit and cancellation. It does not simulate hardware
click delivery across applications. Hover deadlines are subject to normal main-queue and
compositor latency; checking mouse-down after dispatch cannot retroactively correct a click.

#### Evidence and remaining desktop checks

The original Group 1 engine run passed **205/205 checks**; the later September 22
routing run passed **308/308** including both packs. September 30 recorded **306/306**
generic checks and passing pack/art checks. These are dated results, not desktop sign-off.
The release app was rebuilt with the original Group 1 runtime fixes.
Engine tests cover asymmetric masks at 1x/2x/3x, mirror bounds/current atlas cells,
part mirroring, cell-relative proximity, high-frequency velocity and pauses,
click-versus-drag lifecycle, and non-key panel configuration. Klien Director
checks cover click from idle/watching, nearby fast reaction and distant rejection.
Native art validation remains clean.

The temporary desktop probe confirms that its own click counter and focused text
field work. The CUA native tool could not reliably target Lodger's nonactivating
panel (`AXError.notImplemented`); clicks scoped to the background app are not
proof of OS-level click-through. Focus changes caused by selecting apps through
the tool must not be attributed to pet clicks. Live logs include approach/startle
reactions, but are not a controlled hover/exit or focus test.

Still required, using actual desktop pointer actions:

1. Focus a text field in another app. Approach slowly from both sides; Klien should
   watch and face the cursor. Leaving should allow the normal timeout to idle.
2. Click solid body/emblem pixels: a hat tip; underlying app receives no click;
   its existing keyboard focus remains usable. Repeat after facing flips.
3. Click transparent corners and gaps: the underlying control receives the click.
4. Repeat as the pose changes with the cursor stationary: test transparent-to-opaque
   and opaque-to-transparent boundaries, socket/float attachments and both walk directions.
   Verify the underlying app receives transparent clicks and a pet-owned drag retains its
   release as the silhouette moves away. Frame-boundary routing and scoped hover tracking
   are implemented; this step verifies actual WindowServer delivery and focus.
5. Sweep quickly nearby: startle. Sweep far away: no startle. Verify entering and
   leaving the silhouette continues to work after repeated clicks.

#### Reproduce automated checks

```sh
make klien-animations
make test
make engine-test
make app
python3 Tools/characters/verify_klien_runtime.py --behavior
```

### Group 3 — jittery falling (fixed 2026-09-18)

**Owner report:** Klien's descent was visibly jittery. Diagnosed and fixed ahead
of Group 2 sign-off (root cause was already isolated in code) at the owner's
request; grab/drag itself remains separately open.

**Root cause:** `Pet.startLink()` derived the display-link cadence from
`clipFrameRate`, clamped to 8–30 Hz, for every ticking motion kind including
falling. The four-pose falling clip uses 140ms frames, so the clamp requested
about 8 Hz for actual physics/window movement - visibly coarse translation. The
clamp's original justification was per-tick walking; walking now runs in the
render server and starts no display link at all (`beginWalk` calls
`motion.begin(.none, ...)` explicitly, "deliberately no display link").

**Fix:** `Pet.startLink()` now uses a fixed 60 Hz cadence when
`motion.kind == .fall`, independent of the falling clip's own frame count/
duration. Sprite pose timing is untouched - `apply`/`visibleCell` still hold
each art frame for its authored duration. Every other display-link case
(spring-only settling) keeps the original clip-paced cadence, since that path
was not implicated and walking does not use this display link in the first
place. 205/205 engine checks pass; owner confirmed the descent feels smooth on
the desktop after rebuilding.

Still open, not yet separately verified:

- Confirm the display link stops after settling and stays absent in idle and
  render-server walking (expected from the existing `syncDisplayLink`/`stopLink`
  logic, but not independently re-measured after this change).
- Measure active-fall CPU cost at the new 60 Hz cadence.
- Mixed-display falling behaviour belongs to Group 6.
