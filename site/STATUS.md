# Site status — what is done, what is left

Last updated 2026-12-17.

This covers `site/` only. The application's own state is in [`STATUS.md`](../STATUS.md) in
the repository root; nothing here blocks the app.

**Where this stands:** the landing page is a playable demo in the Pixel Shelf design. Every
page builds and passes its checks, and the site is deliberately blocked from deploying until
the legal identity is filled in. It has never been deployed.

Rechecked 2026-12-17: typecheck and lint clean; `npm run verify` fails only on
`[legal-identity]`, for both the root build and the `/lodger` build. A headless-Chrome sweep
of 14 routes at six widths from 320 to 1920 px found no sideways overflow, console error,
external request, skipped heading level or unnamed button. Scripted mouse and keyboard input
confirmed dropping in, watching, clicking, dragging, landing, recolouring, letting out,
following between pages, calling back, pausing and reduced motion.

---

## Done

### Framework and build

- Next.js 16.3.5 (App Router, TypeScript), Tailwind v4, static export to `out/`.
- 10 runtime dependencies, all permissively licensed, all build-time only. Nothing
  third-party reaches a visitor's browser.
- `basePath` driven by one environment variable, so a move to a custom domain is a
  single change rather than a find-and-replace across asset URLs.
- `.nojekyll` shipped, without which GitHub Pages silently drops `_next/` and serves an
  unstyled site.
- Build telemetry disabled locally and in CI.
- Output is 3.6 MB on disk.

### Pages — 16 in total

| Area | Routes |
|---|---|
| Landing | `/` — hero, a day, one line on CPU, pick your lodger, flipbook, move in |
| Making a character | `/docs/pack-format` |
| Characters | `/packs`, plus a detail page per character |
| Legal | `/legal/privacy`, `/terms`, `/cookies`, `/refunds`, `/imprint`, `/data-request` |
| Other | `/credits`, `/accessibility`, `404` |

### Content pipelines

Both run automatically before every build, so the site regenerates from the repository
rather than holding its own copy of anything.

- **Documentation** is copied from `Docs/*.md`, with links rewritten so cross-references
  resolve — to a site route where the document is published, to GitHub where it is not.
  Which documents are public is an explicit allowlist, since `Docs/` also holds internal
  working notes.
- **The character gallery** is built from the real `Packs/*/pack.json` manifests. Name,
  author, licence, description, animations, behaviours and tuning controls all come from
  the manifest, and the counts are computed. Adding a character to the repository adds it
  to the site with no code change. A directory without a manifest is skipped cleanly.
  `Packs/Norn/` has since gained a manifest and now appears as a second character with
  no code change at all, which demonstrates the same property better than the skip did.

### The visual design — Pixel Shelf

Built 2026-12-17 from the owner's Pixel Shelf draft (kept locally, not in git): cream and
sand grounds, 3px ink keylines, square corners, unblurred offset shadows, a gold-and-olive
stepped edge, and a real character strolling along a shelf in the hero. It departs from the
draft in four places: links use a darker gold (the draft's was below AA), no single word of
the headline is coloured, labels and buttons are not in capitals, and the copy is new. All
19 text-carrying colour pairs are checked against WCAG AA at build time.

### The playable demo

Owner's direction, 2026-12-17: get people interested in Lodger, say nothing about testing,
and keep CPU use to one line. So the page shows instead of telling:

- a character that runs on its real behaviour files, and can be clicked, picked up, dropped
  and let out to live along the bottom of every page;
- a day that passes as the visitor scrolls;
- a picker for characters and their looks, which changes them everywhere on the site;
- a flipbook that shows what a character is made of.

The measurement section, claims register, energy protocol and reference audit pages were
removed. How it works is in [`ARCHITECTURE.md`](ARCHITECTURE.md). The previous source is in
`build/backup-before-playable-2026-12-17.tgz` (ignored by git).

### The design handoff seam

Three layers, each replaceable without touching the others: tokens in one `@theme`
block, one swappable component per landing section with a documented props interface,
and shared primitives. `src/app/page.tsx` holds the page's words and the section order
and no markup at all. **The design pass above went through this seam without changing a
single props interface**, which is the seam doing its job rather than being described.

### Legal and accessibility

All policy pages written from how the site actually behaves, on a collect-nothing
basis: no cookies, no analytics, no forms, no third-party requests, system fonts only.
Accessibility work covers a skip link, visible focus, one `<h1>` per page with no
skipped levels, labelled landmarks, alt text on every image, reduced-motion support and
AA colour contrast. Full detail in [`COMPLIANCE.md`](COMPLIANCE.md).

### Security

Tested by attacking the running site. Two real vulnerabilities were found and fixed:

- **Arbitrary file read via a pack manifest** — `"preview": "../../../etc/hosts"` copied
  that file into the published site. On CI this would exfiltrate anything the build
  could read.
- **Arbitrary write via a pack manifest** — a `../` in `identity.id` created directories
  outside `site/`.

Both are now validated against the schema's patterns and re-checked with path
containment. Also added: a frame guard that blocks scam-overlay framing, a Content
Security Policy verified enforced at runtime, a referrer policy, and
`rel="noopener noreferrer"` on every off-site link including those inside rendered
Markdown. Cross-site scripting was tested with a hostile pack and is not exploitable.

Full write-up, including what is *not* fixed, is in [`COMPLIANCE.md`](COMPLIANCE.md).

### Verification

12 automated checks in `scripts/verify-build.mjs`, run by the deploy workflow so a
failing site is never published: routes, `.nojekyll`, no browser storage, no
third-party subresources, image alt text, internal links, form consent, legal identity,
security hardening, external-link `rel`, colour contrast, and agreement between the two
published-document lists.

Beyond those, the following were confirmed by running the site in a browser: all routes
render; no console errors; no horizontal overflow at 375px; table-of-contents anchors
resolve; the production `basePath` configuration produces working links and assets; and
`make engine-test` (205/205 at the time) and `make test` still passed, so `site/` had not
disturbed the Swift project. The engine suite has since grown (306 generic checks
recorded 2026-09-22); that was not rerun as part of the 2026-09-25 recheck.

---

## Left

### Blocking launch

1. **Fill in the legal identity.** `src/lib/legal-config.ts` has four placeholders:
   operator name, postal address, contact address and governing jurisdiction. `npm run
   verify` fails while any remains, and the deploy workflow runs it — so the site cannot
   publish invented or blank business details. This is the only failing check.
2. **Update Next.js.** `npm audit` reports critical advisories against the installed
   16.3.5; a later 16.3.x fixes them. The site is a static export and does not use the
   affected server features, but it should not launch with the finding open.
3. **Merge to `main`.** The site is committed on the `pet-and-site-polish` branch. Merging it
   starts the deploy workflow, which stops at `npm run verify` until item 1 is done.
4. **Enable GitHub Pages** for the repository (source: GitHub Actions) and let the
   workflow run. It has never executed, so the deployment path is configured but
   unproven.
5. **Have the policies reviewed.** They describe the architecture accurately, which is
   the hard part, but no lawyer has read them.

### Clean-up

6. **Delete `drafts/`.** The chosen direction is built. The drafts are gitignored, so
   deleting them cannot be undone; that is left to you.

### Still yours to decide — design

13. **A typeface.** Still the system font stack: no files, no third-party request, no
    licence to track. Pixel Shelf is the direction most helped by a face of its own — a
    pixel or bitmap display face for headings would match the integer grid. If chosen,
    self-host it and record its licence in [`THIRD-PARTY.md`](THIRD-PARTY.md);
    [`ARCHITECTURE.md`](ARCHITECTURE.md) has the procedure. **Do not link a font CDN** —
    it would break the privacy claim and fail a build check.
14. **Photography or a real screenshot of the app**, if you ever want one. The landing
    page's illustrations are deliberately drawings and say so; a genuine screenshot of
    Lodger running would be stronger still, and would need a built, running app.

### Content

15. **Publish `Docs/pack-installation.md`.** Each pack detail page has an "Installing a
    character" section, but the installation guide — limits, replacement by ID, backup
    and recovery — is not among the published documents. Add it to `publishedDocuments`
    in `src/lib/site-config.ts` *and* to the copy in `scripts/sync-docs.mjs`; the verify
    step fails if the two lists disagree. `Docs/release.md` is internal to the release
    process and should stay unpublished until there is a signed download to describe.

### Cannot be fixed on GitHub Pages

These need a host that can set response headers. Putting Cloudflare in front of the
Pages domain solves all three at once; exact configuration is in
[`COMPLIANCE.md`](COMPLIANCE.md).

16. **Sandboxed-iframe clickjacking.** The frame guard blocks ordinary framing, confirmed
    by testing. An attacker using `<iframe sandbox>` disables JavaScript in the frame, so
    the guard never runs. No JavaScript frame-buster can defeat this — it is why
    `frame-ancestors` and `X-Frame-Options` exist as headers.
17. **Hotlinking.** Confirmed working and not preventable: refusing it requires the
    server to inspect the `Referer` header. Exposure is low — small, deliberately public
    assets on GitHub's bandwidth — but it is open, not solved.
18. **No security headers at all** from the host: no `X-Frame-Options`, no
    `Content-Security-Policy`, no `Referrer-Policy`, and `access-control-allow-origin: *`
    on every response. The in-document equivalents are in place where they work.

### Known gaps

19. **No assistive-technology testing.** Checked by keyboard and with scripted DOM
    assertions, not with VoiceOver, NVDA or JAWS by someone who uses them daily.
    Automated checks catch a minority of real accessibility problems, and
    `/accessibility` says so publicly.
21. **Documentation tables scroll sideways on a narrow screen.** They come from the
    repository's Markdown and are wide measurement tables.
22. **The browser sweep is not in the repository.** `verify-build.mjs` has no browser, so
    overflow and focus order stay manual after layout changes. Safari and Firefox are
    untested.

### Deliberately not done

23. `Docs/README.md` and `Docs/future-ideas.md` are not published to the site. Your
    `Docs/README.md` scopes `site/` out of the documentation pass, so publishing them
    looked like a decision for you rather than for me.
24. No blog, docs search, analytics, dark-mode toggle, i18n or newsletter.

---

## Reference

| Document | What it covers |
|---|---|
| [`README.md`](README.md) | Running and deploying the site |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | How it is built and why |
| [`CONTENT.md`](CONTENT.md) | Recipes for changing content |
| [`COMPLIANCE.md`](COMPLIANCE.md) | Privacy, legal, accessibility and security |
| [`THIRD-PARTY.md`](THIRD-PARTY.md) | Dependencies and assets, with licences |
