# How this site is built, and why

Written for whoever picks this up next — possibly you, months from now. It explains the
decisions that are not obvious from reading the code.

## The shape of it

Next.js 16 (App Router) in TypeScript, Tailwind CSS v4, exported as static files and
served by GitHub Pages. React renders at build time only; the pages that result are
almost entirely plain HTML.

```
site/
  scripts/      build-time scripts: content sync and post-build verification
  src/app/      routes. One folder per URL
  src/components/
    sections/   landing-page sections, one file each, designed to be swapped
    gallery/    character gallery
    docs/       documentation chrome
    legal/      policy page furniture
    ui/         small primitives used everywhere
    layout/     header, footer, page width
  src/lib/      data access and configuration. No JSX
  src/content/  GENERATED. gitignored. Never edit
  src/styles/   see globals.css — the token layer
  public/       static assets, including generated ones
```

The rule the folders encode: **`lib/` knows how to get data, `components/` know how to
display it, `app/` decides what appears where.** A component never reads a file.

## Content comes from the repository, not from here

Two build-time scripts run before every build, wired through `prebuild` in
`package.json`:

**`scripts/sync-docs.mjs`** copies documents from `Docs/` into `src/content/docs/`.
On the way it rewrites links — a link to another published document becomes a site
route, and a link to something not published (`CLAUDE.md`, `STATUS.md`) becomes a GitHub
URL. Without that rewriting every cross-reference in those documents would 404.

Which documents are published is an **explicit allowlist**, not a glob, because `Docs/`
also holds internal working notes that track unfinished work. The list lives in
`src/lib/site-config.ts`, and the sync script keeps a copy of it because plain ESM
cannot import a `.ts` module. `verify-build.mjs` checks the two copies agree — that is
what stops them drifting.

**`scripts/sync-packs.mjs`** reads every `Packs/*/pack.json` and writes
`src/content/packs.json`, plus copies each pack's atlases and preview image into `public/packs/`. It
projects an explicit list of fields rather than spreading the manifest, because a pack
manifest is a file from an untrusted folder and this is the boundary where we decide
what reaches a page.

Both outputs are gitignored. There is never a second committed copy to drift from the
source, and the site cannot go stale relative to the repository.

### One thing to know about pack imagery

The site plays characters from the files a pack ships: its atlas and its per-frame
durations. Nothing comes from `reference/`, so every valid pack animates here with no
extra work from its author. Attachments (`socket`, `float`) are not drawn; only the body
clip is.

A character's address is its id with the dots replaced (`/packs/com-lodger-norn/`). Next
treats a last path segment containing a dot as a file name, which broke prefetching and
turned every click into a full page load.

## Markdown is rendered, not compiled as MDX

The obvious approach would be MDX, which lets Markdown contain components. It was
rejected, and this is worth keeping.

The files in `Docs/` are ordinary GitHub Markdown written for a repository. MDX treats
`{` as the start of a JavaScript expression and `<` as the start of a component.
`PACK_FORMAT.md` contains 32 `{` sequences in its JSON examples; `energy-protocol.md`
contains `<tag`-shaped text. Under MDX the build would fail on ordinary prose, and the
person writing documentation would have to learn MDX's escaping rules to describe a JSON
format.

So `src/lib/docs.ts` uses a remark/rehype pipeline that treats the input as Markdown and
nothing more. The whole pipeline runs at build time; no Markdown machinery reaches the
browser.

Two details in that pipeline are load-bearing:

- **`remarkDemoteHeadings`** pushes every heading down a level, so the document's own
  `# Title` becomes an `<h2>`. The page chrome already renders an `<h1>`, and two `<h1>`
  elements on one page breaks the outline screen-reader users navigate by.
- **Table-of-contents ids** come from the same `GithubSlugger` that `rehype-slug` uses,
  including its duplicate-suffix behaviour, so a contents link and its heading always
  agree. `collectHeadings` scans the Markdown line by line rather than the rendered
  tree, specifically so it can skip fenced code blocks — `energy-protocol.md` has shell
  examples full of `#` comments that would otherwise become contents entries.

## Static export: what it rules out

`output: "export"` in `next.config.ts` means there is no server at runtime. Consequences
worth knowing before you plan a feature:

- No API routes, no server actions, no middleware, no on-demand rendering.
- Anything dynamic must either happen at build time or in the browser.
- `images.unoptimized` must be `true`. Next's default image loader resizes on demand and
  needs a server; `next build` fails outright without this.

We use plain `<img>` rather than `next/image` throughout. With optimisation disabled
`next/image` adds a wrapper and gives nothing back, and the images here are tiny pixel
art that must scale with nearest-neighbour, which a plain element gives us directly. The
accessibility half of that trade-off is covered separately: `verify-build.mjs` fails on
any `<img>` without an `alt` attribute.

## basePath: the mistake this site is built to avoid

GitHub project pages are served from a subdirectory — `https://user.github.io/lodger` —
so every absolute URL needs that prefix. `next/link` and `next/image` apply `basePath`
automatically. **A raw `src` attribute does not.**

That asymmetry is the single easiest way to ship a site that works perfectly on your
machine and is visibly broken in production. So:

- `assetPath()` in `src/lib/site-config.ts` prefixes any hand-written asset URL. Use it
  for every `<img src>`.
- `verify-build.mjs` walks the built HTML and checks every internal link and asset URL
  resolves to a file that exists, including the base path. Run
  `NEXT_PUBLIC_BASE_PATH=/lodger npm run build && NEXT_PUBLIC_BASE_PATH=/lodger npm run verify`
  to test the production configuration locally.

`public/.nojekyll` matters for the same reason: GitHub Pages runs Jekyll by default, and
Jekyll ignores directories starting with an underscore — which is where Next puts every
stylesheet and script. Without that file the site deploys "successfully" and loads with
no styling at all.

## The three-layer swap seam

The site was built to have its visual design replaced wholesale. Three layers, each
replaceable without touching the others.

### 1. Tokens — `src/app/globals.css`

Every colour, space, radius and font is a variable in the `@theme` block. Tailwind v4
reads that block and generates matching utilities, so `--color-accent` becomes
`bg-accent`, `text-accent`, `border-accent`. No component contains a hardcoded colour.

The design is **Pixel Shelf**: the product is pixel art, so the page is built the way pixel
art is. An integer grid, 3px keylines, square corners, offset shadows with no blur. Values
come from the character's own locked palette (`Packs/klien/reference/palette.gpl`) and the
gold ramp in `sun-emblem-palette.gpl`.

**The one rule this palette has:** gold and olive are fills, never text on a light ground.
Links use the dark end of the gold ramp. Gold carries text only on the night band.

Base rules live in `@layer base`. Outside a layer they beat every Tailwind utility; a
heading rule written that way once left every heading on the site at regular weight.

Colour pairs that carry text are contrast-checked at build time against WCAG AA. Change
a colour, and if the new pair is not readable enough the build fails. That check is the
point — it makes a redesign safe rather than risky.

### 2. Sections — `src/components/sections/`

One file per landing-page section. Each exports a props interface and takes its artwork
as a `media` slot. `src/app/page.tsx` composes them in order and contains no markup of
its own — only the page's words and the list of sections.

**To replace a section:** write a component with the same props interface, change one
import in `page.tsx`. Nothing else refers to the old file.

**To reorder the page:** move the lines in `page.tsx`.

### 3. Primitives — `src/components/ui/`

`Button`, `Card`, `CodeBlock`, `CopyCommand`, `ExternalLink`, `SkipLink`, `Placeholder`,
`ClipSprite`, `SunMark`. Small controls share the `.chip` class in `globals.css`.

`Placeholder` renders a visibly unfinished box at the intended aspect ratio, labelled
with what art belongs there. It is meant to look unfinished — an art slot that blends in
is one nobody remembers to fill. It is no longer a to-do list: the landing page's slots
are filled, and the remaining uses are genuine runtime fallbacks for a pack that ships
without a preview image, or for a repository with no packs in it at all.

## The playable character

The site does not describe the app, it runs a character. `src/lib/pet/engine.ts` is a small
port of the app's behaviour engine: it reads the state graph `sync-packs.mjs` copies out of
`pack.json` and interprets the same closed vocabulary of events and guards. It names no
character and no state. Change a pack and the one on the website changes with it.

| File | What it does |
|---|---|
| `lib/pet/playable.ts` | The part of a pack the browser needs |
| `lib/pet/engine.ts` | States, clicks, dragging, falling, walking |
| `lib/pet/sprite.ts` | Plays a clip from an atlas with the Web Animations API |
| `lib/pet/recolor.ts` | Recolours an atlas once per look, alpha untouched |
| `lib/pet/store.ts` | What the visitor chose. Memory only, never stored |
| `components/pet/LivePet.tsx` | A character on the bottom edge of its container |
| `components/pet/PetStage.tsx` | A shelf with one on it, and the controls |
| `components/pet/LoosePet.tsx` | One that was let out; lives in the root layout |

It keeps the app's manners: a state sets at most one timer, walking is one animation, only
falling works per frame, and it stops when off screen or in a hidden tab. Recoloured atlases
are `data:` URLs because the content security policy allows those and not `blob:`.

Left out: sounds, attachments (`socket`, `float`), low power and battery events.

**Motion.** The header's button pauses or plays everything (WCAG 2.2.2). A visitor whose
system asks for less motion starts paused, with the character standing, and can press play.

`ClipSprite` is the server-rendered version for pages that only need a looping picture.

**What the site says about performance** is one line in `src/app/page.tsx`. The figure is
process CPU while walking, from `Docs/energy-protocol.md`. Measurements, test evidence and
internal documents are deliberately not published here.

## Adding a self-hosted font

The site deliberately uses a system font stack: no font files, no request to a font CDN,
no licence to track. If the design calls for a specific typeface:

1. Put the `.woff2` files in `public/fonts/`.
2. Add `@font-face` rules to `globals.css` with `font-display: swap`.
3. Point `--font-sans` or `--font-mono` at the new family.
4. Record the font and its licence in `THIRD-PARTY.md` and on `/credits`.

Self-host rather than linking a font CDN. A hosted font makes every visitor's browser
contact a third party and disclose their IP address, which would break the privacy claim
the site makes and fail the no-external-subresources check in `verify-build.mjs`.

## Security: what the document has to do for itself

The host cannot help. GitHub Pages sends no `X-Frame-Options`, no
`Content-Security-Policy`, no `Referrer-Policy`, and returns
`access-control-allow-origin: *` on every response — verified against live Pages
responses, and there is no setting to change any of it. Every protection therefore has
to live inside the document, which is weaker than a header and needs explaining so the
next person does not assume more coverage than exists.

### Untrusted manifests — the boundary that matters

`scripts/sync-packs.mjs` reads strings out of `pack.json` and builds file paths from
them. A pack is a folder from the internet, so that is a path-traversal bug waiting to
happen, and it was one: `"preview": "../../../etc/hosts"` copied that file into the
published site, and a `../` in `identity.id` created directories outside `site/`.

Both fields are now checked against the patterns in `Schema/pack.schema.json` and then
re-resolved with `path.relative` to confirm they stay inside their directory. The
pattern is the first line, the resolution check is what still holds if the pattern is
ever loosened.

**Why the schema was not enough:** it already forbids these values, but it is enforced
by the pack validator, not by this script, which read the manifest directly. Any new
code that takes a path from pack data must go through `resolveWithin`.

### FrameGuard and its stylesheet rule

`src/components/layout/FrameGuard.tsx` sets `data-framed="true"` on `<html>` when the
page is not the top window; a rule in `globals.css` hides the body and shows a warning.
The split is deliberate and was arrived at by failing twice:

- A version that built its warning with an `innerHTML` string containing a literal
  `</head>` closed the document head early and truncated the script mid-token. It never
  ran, and the page looked protected.
- A version that rewrote `document.body` was undone by React hydration a moment later,
  which re-rendered the clickable page back into the attacker's frame.

Hence: change one attribute, let a compiled CSS rule do the hiding. React can reconcile
a DOM edit away; it cannot reconcile away a stylesheet.

**Two rules for editing that script.** It contains no HTML markup literals — no
`</script>`, no `</head>`. And it does not restructure the DOM.

**What it does not stop:** a sandboxed iframe, which runs the page with JavaScript
disabled. Confirmed, not assumed. Only a real `frame-ancestors` header closes that, and
`frame-ancestors` is ignored in a `<meta>` tag.

### Content Security Policy

Defined in `src/lib/site-config.ts` and delivered as a `<meta http-equiv>` tag, since
there is no header to put it in. Verified enforced at runtime by watching the browser
block an external image and an external script and name the directives.

`script-src` and `style-src` need `'unsafe-inline'` — Next's static export emits an
inline hydration script, and per-request nonces need a server. `frame-ancestors`,
`report-uri` and sandbox do nothing in meta form.

It is the browser-enforced version of the promise the privacy policy makes: a
third-party tracker cannot be added without also editing the policy.

### Rendered Markdown is the one place the link component does not reach

Links written inside `Docs/*.md` never pass through `ExternalLink`, so they had no
`rel`. A small rehype step in `src/lib/docs.ts` adds `rel="noopener noreferrer"` to
every off-site link, and `verify-build.mjs` checks every page for it.

## Verification

`scripts/verify-build.mjs` is not a test suite; it is a set of assertions about the
*built output*, and it is what turns the site's promises into things that fail loudly.
It checks routes exist, `.nojekyll` is present, no browser storage appears anywhere, no
third-party subresource is loaded, every image has alt text, every internal link
resolves, no form lacks a consent control, the legal identity is filled in, colour
contrast meets AA, and the two document lists agree.

The deploy workflow runs it, so a site failing any of these is never published. See
[`COMPLIANCE.md`](COMPLIANCE.md) for what each check is protecting.

What it cannot check, because it has no browser: layout overflow at small widths, focus
order, and how anything sounds in a screen reader. Those remain manual.
