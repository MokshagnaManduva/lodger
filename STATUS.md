# Status

Updated 2026-12-11. **This is the only file that records the project's current state.**
Update it when work lands; do not restate status in `CLAUDE.md`, `README.md` or `Docs/`.
Dated verification records up to 2026-11-16 are in
[Docs/history/2026-11-16-status-log.md](Docs/history/2026-11-16-status-log.md).

**Lodger is a working development build, not a public release.** App version `0.4.0`.
Two characters are bundled: Klien 0.5.0 (first-run default) and Norn 0.4.0. Pack format 2
is current; format 1 packs still load.

## What works

| Area | State |
|---|---|
| Core companion | Menu-bar app, pack discovery, cursor reactions, click versus drag, falling, render-server walking, multi-display recovery |
| Settings | Four tabs: Character, Behaviour, Appearance, General. Preview and metadata, size, per-control and whole-character reset, sound and volume, removal to Trash |
| Pack-declared controls | Sliders and toggles (`scaleBy`, `weightBy`, `{"knob": ...}`, `flag`, `controls.changed`). Klien has nine, Norn five. Norn's wandering is off by default so her resting states stay quiescent |
| Looks | Colour maps applied once at atlas load. Klien: four colourways and three emblem metals. Norn: four potion colours. Owner approved them on 2026-11-16 |
| App-level options | Show character, Opacity, Stay in place, Calmer on battery, Launch at login |
| Pack import | Runtime schema, semantic and asset validation, contained paths, staged replacement by ID with tested rollback |
| Updates | Manual HTTPS feed check that opens a download URL |
| CI | The hosted macOS workflow runs pack and art checks, engine checks with both characters, both Director suites, separation and release tests. Last observed passing on 2026-12-11 at commit `a20639d`, which contains every code move of the reorganization |

## Last verified

2026-12-11, after the repository reorganization (no engine, pack or behaviour change):

- `make test`, `make klien-test`, `make norn-test`, `make separation`, `make release-test` pass.
- **377/377 engine checks** with both packs; **92 Norn Director checks**; 12 update-feed checks.
- `make klien-animations`, `make norn-animations` and `make klien-idle` rebuild both packs
  with no change to any tracked file.
- **89/89 app checks** (`make app-test`) and `make release-check` pass.
- The bundled packs are byte-identical to the bundle built before the reorganization, with
  one intended exception: Norn's `CREDITS.md`, whose three file paths now name the moved
  reference files.
- Both galleries in `Packs/Norn/reference/gallery/` load from disk in a headless browser
  (12 of 12 runtime studies; the original six-study check passes).

## Open work

| Area | Still needed |
|---|---|
| Live desktop acceptance | Nothing in Settings, import, Trash or pointer routing has been signed off with real desktop input. The checklist is in [Docs/acceptance.md](Docs/acceptance.md). Computer-use access to the isolated acceptance app was rejected on 2026-09-30 |
| Interaction groups | Grab and drag, walking and interruption, pose transitions, displays and recovery, idle and system events are pending; see the group table in [Docs/acceptance.md](Docs/acceptance.md) |
| Energy | Certification is **deferred by the owner (2026-09-30)**, not passed. Needs a quiet machine on battery: isolated idle, normal behaviour and hover measured separately, plus WindowServer, wake-ups, memory and package power. Norn with wandering on and Klien at non-default slider values are unmeasured. `make energy-check` does not exist yet. See [Docs/energy-protocol.md](Docs/energy-protocol.md) |
| Authoring tools | `packtool generate` makes an incomplete scaffold and `preview` is a static contact sheet. Missing: a valid starter pack, reproducible generic animation generation, animated previews with anchor traces, `doctor`, the remaining generic lint |
| Art | Klien: native runtime turnaround, transition polish, art acceptance. Norn: interrupt and prop continuity polish; the high-five, page and sneeze concepts. Perching stays deferred |
| CI | `make app-test` and `make release-check` are not in the workflow. Separation coverage could go beyond asset extensions and character names |
| Tooling | `Tools/packtool/` is not fully generic yet: `audit_cells.py`, `audit_reference.py`, `measure_energy.py` and the `palette`/`pixelize` defaults in `packtool.py` still default to a bundled character's paths |
| Branding and licences | Owner approval of the app licence choice, asset provenance and attribution, branding, support metadata. Norn's CC BY-NC 4.0 is confirmed |
| Packaging | Credentialed Developer ID signing, accepted notarization, final distribution, clean-machine install test |
| Updates | Hosted feed and key configuration, end-to-end delivery, in-app authenticated download, automatic installation |
| Import recovery | Automatic recovery after process or power loss between filesystem renames is not implemented; manual steps are in [Docs/pack-installation.md](Docs/pack-installation.md) |

Smaller known gaps:

- "No emblem" for Klien was not built: recolouring cannot remove a prop, and the toss would
  be empty-handed. It needs per-option texture overrides plus a mask.
- Klien's colourways tint hat, hair, suit and cape together because they share one dark
  ramp; black hair would need the base art re-authored with a separate hair ramp. Norn's
  irises share two of the potion purples and shift slightly with the potion colour.
- Launch at login has only run through a test double; it needs a run from the built app,
  ideally a signed one.
- Calmer on battery and Stay in place are verified at the Director and controller level,
  not by watching a character on battery.
- With Klien's cursor watching switched off the pointer monitor stays installed, because
  clicks and grabs still need it.
- Audible playback and system mute / Do Not Disturb behaviour are unverified; both bundled
  characters are silent.

## Next work, in order

1. **Rebuild and finish Settings and import desktop acceptance.** Previews, selectors, real
   import dialogs and Trash, reset, persisted sizes after relaunch, screen position.
2. **Complete pointer and desktop acceptance.** Opaque and transparent clicks and focus with
   real input, drag from each action, walking interruption, landing, mixed displays,
   sleep/wake, low power, occlusion, display-link shutdown.
3. **Resume energy verification when the owner schedules it.**
4. **Complete art and author tools.**
5. **Complete the public release.** Licence, provenance and branding; signing and update
   keys and hosting; notarization; fresh install and update delivery.

## The website

`site/` and `.github/workflows/site.yml` are the owner's uncommitted local work and are
tracked separately in `site/STATUS.md`. The site has never been deployed; pushing it to
`main` would trigger the public deployment. It does not block anything above. Its own
documents still mention `left.md`, which is now this file.
