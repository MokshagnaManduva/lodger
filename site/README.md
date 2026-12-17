# Lodger website

The public website for Lodger: landing page, documentation, and the character gallery.

It is a **static site** — every page is generated at build time and served as plain HTML.
There is no server, no database and no runtime API.

```bash
cd site
npm install
npm run dev          # http://localhost:3000
```

## The commands that matter

| Command | What it does |
|---|---|
| `npm run dev` | Syncs content, then starts the development server |
| `npm run build` | Syncs content, then builds the static site into `out/` |
| `npm run verify` | Checks the built site. Run it after `build` |
| `npm run sync` | Regenerates docs and gallery data from the repository |
| `npm run typecheck` | TypeScript, no emit |
| `npm run lint` | ESLint |

`npm run build` runs `npm run sync` automatically first, so you rarely call `sync` by
hand. Call it when you have edited something in `Docs/` or `Packs/` and want the dev
server to pick it up.

## Where the content comes from

Two things on this site are **generated from the repository**, not written here:

- **Documentation pages** come from `Docs/*.md`. Edit the Markdown in `Docs/`; the site
  republishes it. Never edit the copies under `src/content/`, which are gitignored and
  overwritten on every build.
- **The character gallery** is built from the real `Packs/*/pack.json` manifests. Adding
  a character to the repository adds it to the site with no code change here.

Everything else — page copy, section order, navigation — lives in
`src/lib/site-config.ts`.

## Before this goes live

`npm run verify` currently fails on one check, deliberately:

```
[legal-identity] 18 page(s) still show unfilled legal details
```

The legal pages are written, but the operator name, address, contact address and
governing jurisdiction are placeholders. Fill them in at `src/lib/legal-config.ts`. The
build is designed to fail until you do, so the site cannot be published with invented or
blank business details.

## Deployment

Pushing to `main` with changes under `site/`, `Docs/` or `Packs/` triggers
`.github/workflows/site.yml`, which builds, verifies and publishes to GitHub Pages.

The site is served from a subdirectory (`/lodger`), so `NEXT_PUBLIC_BASE_PATH` is set in
that workflow. If you move to a custom domain served from the root, set it to `""` —
that is the only change needed.

## Further reading

- [`STATUS.md`](STATUS.md) — **what is done and what is left** — start here
- [`ARCHITECTURE.md`](ARCHITECTURE.md) — how it is put together and why
- [`CONTENT.md`](CONTENT.md) — recipes for changing things
- [`COMPLIANCE.md`](COMPLIANCE.md) — the privacy, legal and accessibility commitments,
  and how each is enforced
- [`THIRD-PARTY.md`](THIRD-PARTY.md) — every dependency and asset, with its licence
