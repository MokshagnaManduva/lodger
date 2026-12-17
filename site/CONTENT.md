# How to change things

Task-by-task recipes. Each says which file to open and what to expect afterwards.

If you are looking for *why* something is built the way it is, that is
[`ARCHITECTURE.md`](ARCHITECTURE.md).

---

## Change wording on the landing page

**File:** `src/app/page.tsx`

All the page's words are there, passed as props. There is no markup in that file, so you
can edit text without reading component code.

Site-wide strings — the tagline, the repository URL, the minimum macOS version — are in
`src/lib/site-config.ts`.

---

## Reorder the landing page, or remove a section

**File:** `src/app/page.tsx`

Move or delete the lines. Each section is self-contained; nothing depends on the order.

---

## Replace a section with a designed version

1. Open the section you are replacing in `src/components/sections/` and read its exported
   props interface.
2. Write your component with the same interface.
3. Change that one import in `src/app/page.tsx`.

Nothing else in the site refers to a section component, so there is nothing else to
update. If your version needs different props, change the interface and the call site
together — they are the only two places.

---

## Change the landing page

All its words are in `src/app/page.tsx`, including the hours in "A day with…". Each hour has
a `sky` (`dawn`, `day`, `afternoon`, `dusk`, `night`) and a list of `clips`, best first; the
first one the character has is shown.

The first character in the gallery stars in the hero and the day. The flipbook uses whoever
has a `greet` animation.

Performance gets one line. Do not add measurements or test evidence to the site.

---

## Drop in a real image

Placeholders are still used where art genuinely may not exist — a pack with no preview
image, or a repository with no packs. To find every one:

```bash
grep -rn "<Placeholder" src/
```

Each gives the intended dimensions and a label describing what belongs there.

1. Put the image in `public/` (for example `public/art/hero.png`).
2. Replace the `<Placeholder .../>` with an `<img>`:

```tsx
<img
  src={assetPath("/art/hero.png")}
  alt="Describe what the image shows, not that it is an image"
  width={640}
  height={480}
/>
```

**Use `assetPath()`** — imported from `@/lib/site-config`. A raw `src="/art/hero.png"`
works locally and 404s in production, because the deployed site lives under `/lodger`.
`npm run verify` catches this.

**Always write alt text.** The build fails on an image without an `alt` attribute. For
purely decorative images, `alt=""` is correct and passes.

For pixel art, add `className="pixelated"` so browsers do not smooth it.

---

## Change the colours, spacing or fonts

**File:** `src/app/globals.css`, the `@theme` block.

Every visual value on the site is a variable there. Change one and it propagates
everywhere — Tailwind generates the utilities from those variables.

After changing colours, run `npm run build && npm run verify`. The verifier checks text
and background pairs against WCAG AA contrast thresholds and **fails if a pair is not
readable enough**. If it fails, adjust the value; do not remove the check.

To add a new colour, add `--color-<name>` to the block; `bg-<name>` and `text-<name>`
become available immediately. If it will carry text, add the pair to `contrastPairs` in
`scripts/verify-build.mjs`.

**One rule the current palette has:** gold and olive are fills, never text on a light
ground. Links use the dark end of the gold ramp (`--color-accent`). Gold carries text only
on the night band. The contrast gate fails the build if a listed pair is unreadable.

---

## Publish another document from `Docs/`

Two files, and they must agree:

1. `src/lib/site-config.ts` — add an entry to `publishedDocuments` with the source
   filename, a URL slug, a title and a one-line summary.
2. `scripts/sync-docs.mjs` — add the matching `{ sourceFile, slug }` to its own list.

The duplication exists because the sync script is plain ESM and cannot import a
TypeScript module. `npm run verify` fails if the two lists disagree, so a mistake here is
caught rather than producing a missing page.

If the document references images, add their filenames to `publishedImages` in the sync
script so they are copied into `public/proof/`.

Then `npm run sync` and the page appears at `/docs/<slug>`.

**Do not edit anything in `src/content/`.** It is generated and overwritten on every
build.

---

## Add a character to the gallery

Nothing to do here. Put the pack in the repository's `Packs/` directory with a valid
`pack.json` and it appears on `/packs` at the next build, with its own detail page.

The gallery reads name, version, author, licence, description, capabilities, animations,
behaviours and tuning controls from the manifest, and computes the counts itself.

If the pack has a `preview` image in its manifest it is used as the thumbnail; otherwise
a labelled placeholder appears. Every animation plays from the pack's own atlas; there is
nothing to generate.

If a manifest will not parse, the build fails and names the file — the gallery never
silently loses a character.

**Two fields are validated, and the build refuses the pack if either is wrong:**

- `identity.id` must be a reverse-DNS name (`com.example.mycharacter`). It becomes a
  directory name and a URL.
- `identity.preview` must be a relative path inside the pack, with no `..` and no
  leading slash.

Both match `Schema/pack.schema.json`, and both are checked here as well because this
script reads the manifest directly rather than going through the pack validator. They
are a security boundary, not a style rule: a `..` in either field was previously enough
to read an arbitrary file off the build machine and publish it, or to write outside the
site. See COMPLIANCE.md. If you add code that takes a path from pack data, put it
through `resolveWithin` in `scripts/sync-packs.mjs`.

---

## Change the CPU line

It is one line in `src/app/page.tsx`. Keep it to a figure `Docs/energy-protocol.md`
supports, and say what it measures: CPU, not battery.

---

## Change navigation

**File:** `src/lib/site-config.ts` — `primaryNavigation` for the header,
`footerNavigation` for the footer.

The GitHub link in the header is separate, since it is styled as an external link and
always sits last.

---

## Fill in the legal details before launch

**File:** `src/lib/legal-config.ts`

Replace the four `UNFILLED` markers: `operatorName`, `operatorAddress`, `contactEmail`,
`jurisdiction`. Until you do, `npm run verify` fails and the deploy is blocked — by
design, so the site cannot publish invented business details.

`contactEmail` must be an address somebody actually reads: it is the route for privacy
questions, data requests and accessibility problems.

Update `policiesLastUpdated` when you change the substance of a policy, not for typos.

---

## Add a form

Stop and read [`COMPLIANCE.md`](COMPLIANCE.md) first. There are currently no forms, and
the privacy policy states that nothing is collected.

The verifier fails any form that lacks both an unchecked consent control and a link to
the privacy policy, and fails outright on a pre-checked control. You will also need to
update `/legal/privacy` to describe what the form collects, why, and for how long it is
kept.

---

## Add analytics

Also read [`COMPLIANCE.md`](COMPLIANCE.md) first. This is a bigger change than it looks:
the site currently states on three pages that it collects nothing, and two automated
checks enforce it.

`src/lib/consent.ts` documents the full activation procedure.

---

## Move to a custom domain

1. Set `NEXT_PUBLIC_BASE_PATH: ""` in `.github/workflows/site.yml`.
2. Add a `CNAME` file to `public/` containing the domain.
3. Configure the domain in the repository's Pages settings.

That is the whole change — no URL in the source contains the base path.
