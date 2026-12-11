# Repository reorganization — design

Approved by the owner on 2026-12-11.

## Intent

The repository has grown by accretion. Status is recorded in six documents that disagree,
`CLAUDE.md` is 762 lines and is loaded into every session, tests sit in four folders, and
one pack mixes shipped files with a web gallery and source art. The owner stated that only
Claude will work on this project, so the layout should serve one reader who starts every
session cold: one place for each kind of fact, and a short always-loaded file.

A second piece of work (new workflows, customizations, pipelines and creations) follows
this one and is designed separately.

## Goals

- One status and backlog file. No other document restates status.
- `CLAUDE.md` holds rules, architecture and a file map only, at roughly 200 lines.
- Every test runner under `Tests/`, except the SwiftPM self-test target.
- `Tools/packtool/` holds generic tooling only.
- A pack's root holds only what ships and its README; everything else is under `reference/`.
- Every existing `make` target and the hosted CI workflow keep passing.

## Non-goals

- No change to engine behaviour, pack format, pack contents or shipped bytes.
- No change to `site/` or `.github/workflows/site.yml`. They are the owner's uncommitted
  work, and pushing them to `main` would trigger the public website deployment.
- No renaming of `Docs/` or `Packs/`: the website's sync scripts and CI read those names.
- No rewriting of historical evidence. It moves; its text is not edited.

## Anti-goals

- Losing a recorded measurement, verification result or owner decision.
- A `CLAUDE.md` that drops either of the two rules or the reasoning behind them.
- A bundled pack that changes by a single byte.

## Approaches

1. **Consolidate in place (chosen).** Keep the top-level folders, merge overlapping
   documents, move history to `Docs/history/`, sort tools and tests by owner. Smallest
   blast radius; the website and CI keep working.
2. **Full restructure with lowercase names and a monorepo layout** (`apps/`, `packages/`).
   Tidier names, but it breaks the website's sync scripts and every documented command for
   no gain to a single maintainer.
3. **Documents only.** Fixes the worst problem but leaves tests in four folders and
   character builders inside the generic tool, which is the same scatter in code.

## Target layout

```
CLAUDE.md        rules, architecture, file map
STATUS.md        the only status and backlog file (replaces left.md)
README.md        short overview and commands
Docs/
  PACK_FORMAT.md  energy-protocol.md  reference-audit.md   (names kept: the website publishes them)
  pack-installation.md  release.md  future-ideas.md
  acceptance.md          (product-acceptance.md + interaction-plan.md)
  art-pipeline.md        (CLAUDE.md section 7)
  history/               finished specs and plans, dated verification log
Packs/<id>/      pack.json, atlas/, masks/, preview.png, LICENSE, CREDITS.md, README.md
  reference/     source art, drafts and galleries; never shipped
Tools/packtool/  generic tooling only
Tools/characters/  one builder per bundled character
Tests/           packtool/, characters/, release/, AppChecks/, Fixtures/
Engine/ Schema/ Scripts/ Assets/   unchanged
```

Two corrections found while planning, both to honour "leave `site/` alone":

- The website's sync scripts read `Docs/PACK_FORMAT.md`, `Docs/energy-protocol.md`,
  `Docs/reference-audit.md`, three PNGs in `Docs/`, and
  `Packs/<id>/reference/all-scenarios-v1/previews`. Those names and paths are kept, so a
  pack's non-shipped folder stays `reference/` rather than becoming `source/`.
- The engine self-test is a SwiftPM target and must stay inside `Engine/`. Every other
  test runner moves under `Tests/`.

## Decided by the owner

- The layout above.
- `site/` is left alone.
- Work happens on a branch, one commit per tested step, pushed.

## Left to the builder

- Exact file names inside `Tests/` and `Packs/<id>/reference/`.
- How `CLAUDE.md` text is divided between `CLAUDE.md`, `STATUS.md` and `Docs/art-pipeline.md`,
  provided no rule, measurement or decision is dropped.

## Deleted outright

- `Docs/whats-left.md` (a pointer stub) and `Docs/README.md` (replaced by the map in `CLAUDE.md`).
- The root `sun_emblem.tiff`, byte-identical to `Packs/klien/reference/sun-emblem.tiff`.

## Verification

After each step: `make test`, `LODGER_TEST_PACKS=Packs/klien:Packs/Norn make engine-test`,
`make klien-test norn-test`, `make separation`, `make release-test`. Before finishing:
`make app-test` and `make release-check`, and a byte comparison of the bundled packs
against the bundle built from `main`.
