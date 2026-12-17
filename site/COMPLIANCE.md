# Compliance

What this site promises, where each promise lives, and how it is kept true.

**These documents are not legal advice.** They were written by the project and describe
how the site and the application actually behave, which is the part that is easy to get
wrong. Have them reviewed by a lawyer before promoting the site, particularly the terms
of use and the jurisdiction-specific parts.

## The strategy: collect nothing

Most of a privacy checklist becomes straightforward if there is nothing to protect. This
site:

- sets no cookies and writes nothing to browser storage
- runs no analytics and loads no third-party scripts
- uses system fonts, so no font service is contacted
- has no forms, no accounts, no newsletter and no comments
- is a set of static files with no server-side logic at all

That is a stronger position than collecting data carefully, and it is cheaper to
maintain. The rest of this document is mostly about keeping it true.

## Verified automatically

`scripts/verify-build.mjs` runs in the deploy workflow. **If a check fails, the site is
not published.** These are the assertions, and what each is protecting:

| Check | What it asserts | What it protects |
|---|---|---|
| `routes` | Every expected page was emitted | A page silently vanishing from the build |
| `nojekyll` | `.nojekyll` exists in the output | GitHub Pages dropping `_next/` and serving an unstyled site |
| `no-browser-storage` | No cookie, localStorage, sessionStorage or IndexedDB use anywhere in the output | The cookie policy's central claim |
| `no-external-subresources` | No script, stylesheet, image, font or frame loads from another origin | The privacy policy's claim that no third party sees you |
| `image-alt-text` | Every `<img>` has an `alt` attribute | Screen-reader users hearing filenames |
| `internal-links` | Every internal link and asset URL resolves to a real file, including the base path | A deployed site with broken links and missing images |
| `form-consent` | No form exists without an unchecked consent control and a privacy-policy link; no pre-checked consent | A form being added without anyone revisiting privacy |
| `legal-identity` | No unfilled legal placeholder reaches a page | Publishing invented or blank business details |
| `colour-contrast` | Text/background token pairs meet WCAG 2.2 AA | A redesign quietly making the site unreadable |
| `document-lists` | The two published-document lists agree | A documentation page that 404s or never renders |
| `security-hardening` | Every page carries the CSP meta, the referrer policy and the frame guard, and a stylesheet carries the matching rule | Losing framing/CSP protection silently in a layout change |
| `external-link-rel` | Every off-site link has `rel="noopener noreferrer"` | Referrer leakage and tabnabbing, including from rendered Markdown |

Run them locally:

```bash
npm run build && npm run verify
```

To test the production configuration, which is where base-path bugs appear:

```bash
NEXT_PUBLIC_BASE_PATH=/lodger npm run build
NEXT_PUBLIC_BASE_PATH=/lodger npm run verify
```

## Web security

Everything in this section was tested by attacking the running site, not by reading the
code. Two real vulnerabilities were found and fixed that way; the remaining limitation
is stated plainly because it cannot be fixed on the current host.

### The host sends no security headers

Checked against live GitHub Pages responses:

```
$ curl -sI https://pages.github.com/
server: GitHub.com
content-type: text/html; charset=utf-8
access-control-allow-origin: *
...
```

There is no `x-frame-options`, no `content-security-policy`, no `referrer-policy` and
no `x-content-type-options` — and GitHub Pages provides no way to add them. It also
sends `access-control-allow-origin: *` on every response, so any website's JavaScript
can read this site's pages, not merely link to them.

Everything below is therefore done inside the document, which is weaker than a header
but is what the host allows.

### Clickjacking — can this page be overlaid by a scam site?

**Before:** yes, completely. An attacker page embedding the site in an `<iframe>` with a
fake "Download Lodger Pro Installer.dmg" button over it rendered perfectly.

**Now:** `src/components/layout/FrameGuard.tsx` sets `data-framed="true"` on `<html>`
when the page is not the top window, and a rule in `globals.css` hides the entire body
and shows a warning. Re-tested with the same attacker page: nothing of ours renders, so
there is no clickable surface to overlay.

Two things were learned getting there, both recorded in the component:

- The first version's warning markup contained a literal `</head>`, which closed the
  document head early and **truncated the script mid-token**. It threw
  `Invalid or unexpected token` and never ran. The page looked protected and was not.
- The second version rewrote `document.body`. React hydrated a moment later, found a
  mismatch, re-rendered, and **put the clickable page back**. Hence the current design:
  change one attribute, let a stylesheet rule do the hiding.

**The limitation, stated plainly.** An attacker who uses
`<iframe sandbox="allow-forms" src="...">` runs the page with JavaScript disabled. The
guard never executes and the site renders normally inside the frame. This was confirmed,
not assumed. **No JavaScript frame-buster can defeat a sandboxed iframe** — that is
precisely why `frame-ancestors` and `X-Frame-Options` exist as headers, and
`frame-ancestors` is ignored when written in a `<meta>` tag.

So: naive framing is now blocked; a determined attacker using a sandboxed frame is not.
Closing that gap requires a host that sets headers.

### To close it properly

Put the site behind anything that can set response headers and add:

```
Content-Security-Policy: frame-ancestors 'none'
X-Frame-Options: DENY
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
```

- **Cloudflare** in front of the Pages domain: a Transform Rule → Modify Response
  Header. Free tier is enough, and it also gives hotlink protection.
- **Netlify:** a `_headers` file at the publish root.
- **Vercel:** a `headers` block in `vercel.json`.

None of these needs a code change beyond removing the now-redundant guard, and
`NEXT_PUBLIC_BASE_PATH` would become `""` on a custom domain.

### Hotlinking — can assets be used on someone else's site?

**Yes, and this cannot be prevented on GitHub Pages.** Confirmed: a page on another
origin embedded the character preview, an animation and a proof screenshot, and all
three loaded.

Hotlink protection requires the server to inspect the `Referer` header and refuse, which
needs header/server control GitHub Pages does not give. Cloudflare's hotlink protection
would solve it at the same time as the headers above. The practical exposure is low —
the assets are small, deliberately public, and the bandwidth is GitHub's — but it is an
open item, not a solved one.

The `referrer` meta tag limits what *this* site leaks when a visitor follows a link
outward, which is the reverse direction and is handled.

### Content Security Policy

Delivered as a `<meta http-equiv>` tag because the host cannot send a header. Verified
enforced at runtime — the browser named the directives when blocking:

```
Loading the image 'https://www.google.com/favicon.ico' violates the following
Content Security Policy directive: "img-src 'self' data:". The action has been blocked.

Loading the script 'https://example.com/x.js' violates ... "script-src 'self'
'unsafe-inline'". The action has been blocked.
```

This is the browser-enforced version of the privacy promise: a third-party tracker
cannot be added to this site without also editing the policy.

`script-src` and `style-src` need `'unsafe-inline'`: Next's static export emits an
inline hydration script, and nonces require a server to generate them per request.
`frame-ancestors`, `report-uri` and sandbox are ignored in meta form.

### Untrusted pack manifests — two vulnerabilities found and fixed

A character pack is a folder from the internet, and `scripts/sync-packs.mjs` reads
strings out of its manifest and builds file paths from them. Both of these were live and
were confirmed by building a hostile pack and running the real build:

| Field | Payload | What happened |
|---|---|---|
| `identity.preview` | `../../../../../../etc/hosts` | `/etc/hosts` was copied into the published site as `preview.png` — **arbitrary file read, published to the public web** |
| `identity.id` | `../../../evil` | A directory was created outside `site/`, in the repository root — **arbitrary write on the build machine** |

The first is the serious one. On a CI runner building an untrusted contribution it
exfiltrates any file the build process can read, straight onto the public site.

Fixed by validating both fields against the patterns in `Schema/pack.schema.json` and
then re-checking the resolved path stays inside its directory with `path.relative`. Both
exploits now fail the build with a named error, as does an absolute path. Re-tested.

**Why this needed fixing here rather than relying on the schema:** the schema already
constrains these fields, but it is enforced by the pack validator, not by this script.
The site build read the manifest directly. That gap is the whole bug.

### Cross-site scripting

Not exploitable through pack data. Tested with a pack carrying `<script>`, `<img
onerror>` and `<svg onload>` payloads in its name, author, licence, description, clip
names and tuning labels. Built the site, loaded the page, and checked at runtime: zero
payloads fired, zero inline event handlers in the DOM, and every payload rendered as
literal text. React escapes interpolated values, and the only `dangerouslySetInnerHTML`
on the site renders repository Markdown through a pipeline that does not pass raw HTML
through.

### Other checks

- **No source maps** are published — verified, zero `.map` files in the output.
- **No dotfiles or secrets** in the output beyond `.nojekyll`.
- **Every off-site link** carries `rel="noopener noreferrer"`, including links inside
  rendered Markdown, which bypass the site's own link component and were initially
  missing it.
- **HTTPS** is enforced by GitHub Pages, and `upgrade-insecure-requests` is in the CSP.

Regression coverage for all of this is in `scripts/verify-build.mjs` under the
`security-hardening` and `external-link-rel` checks, so the protections cannot be
dropped silently.

## Every requirement, and where it is met

### Policies

| Requirement | Where |
|---|---|
| Privacy policy | `/legal/privacy` |
| Terms of service | `/legal/terms` |
| Refund policy | `/legal/refunds` |
| Cookie policy | `/legal/cookies` |
| Business details | `/legal/imprint`, plus the footer on every page |
| Data deletion request | `/legal/data-request` |
| Accessibility statement | `/accessibility` |
| Credits and licences | `/credits` |

All are linked from the footer of every page, so a reader never has to hunt for them.

### Consent

**Cookie consent banner** — built as `src/components/legal/ConsentBanner.tsx`, and
**inert**, because the site stores nothing. The storage helpers it would need
(`readConsent`, `writeConsent`, `clearConsent`) are written and reviewable in
`src/lib/consent.ts`, and are imported by nothing while consent is not required. That is
why the `no-browser-storage` check passes: the code exists but never reaches the browser.

A banner on a site that stores nothing is not a neutral addition — it adds a click to
every visit and trains people to dismiss consent dialogs unread, which is the behaviour
the rules exist to prevent. So the honest implementation is to store nothing and say so.

**If a tracker is ever added**, `src/lib/consent.ts` documents the activation steps. The
design rules that must hold: reject exactly as easy and prominent as accept, nothing
pre-checked, the site fully functional when consent is refused, no blocking interstitial,
no re-prompting.

**Form consent** — there are no forms. The verifier fails any form lacking an unchecked
consent control and a privacy-policy link, so adding one forces the question.

**Age consent for children's data** — `/legal/privacy` states the site and app are not
directed at children under 13 (COPPA) or under 16 (UK/EEA), and that nothing is knowingly
collected from them. Since nothing is collected from anyone, this holds trivially.

### Data minimisation

**No unnecessary data** — none is collected. Enforced by `no-browser-storage` and
`no-external-subresources`.

**Third-party audit** — every dependency and asset is inventoried in
[`THIRD-PARTY.md`](THIRD-PARTY.md) and listed on `/credits`. Every dependency runs at
build time only; none is served to a visitor. Next.js build telemetry is disabled, both
locally and via `NEXT_TELEMETRY_DISABLED: "1"` in the workflow.

The one third-party request in the whole system is a GitHub API call for the repository's
star count. It happens **on the build machine**, never in a visitor's browser, and its
result is baked into the HTML. If it fails, the build continues without the number.

**Data deletion** — `/legal/data-request` gives a real route and a commitment to respond
within 30 days, even though the answer is that nothing is held. A right nobody can
exercise is not a right.

### Honesty

**No unsupported claims** — this is the requirement with the most teeth here, because the
project makes performance claims and its own documentation is careful about their limits.

The site quotes one figure: about 0.1% of one CPU core while a character walks. It comes
from `Docs/energy-protocol.md`, where three runs measured 0.097%, 0.096% and 0.128%, and the
line names what it is.

Specifically, the site does **not** claim: a whole-system power saving, a battery-life
improvement, a WindowServer impact, or any figure marked "not yet measured" in
`Docs/energy-protocol.md`.

**No hidden fees** — nothing is sold. `/legal/refunds` enumerates what does not exist.
Standing constraint: **no pricing surface may be added without a real refund policy
alongside it.**

**No fake reviews** — no testimonials, ratings or endorsements appear anywhere. If any
are ever added they must be real, attributable and used with permission.

**No dark patterns** — the rules this site holds to:

- no fake urgency, countdowns or invented scarcity
- no pre-checked boxes, ever
- refusing is exactly as easy as accepting
- no confirm-shaming ("no thanks, I like wasting battery")
- no disguised advertising; external links are marked and open with `rel="noopener noreferrer"`
- no interstitials or pop-ups covering content
- no fake scarcity of characters, and no artificial gating of documentation

### Accessibility

Targets WCAG 2.2 AA. Automated and manual coverage, honestly separated:

**Enforced by the build:** alt text on every image, colour contrast for every text/background
token pair.

**Built in by construction:** a skip link first in the tab order on every page, visible
focus indicators, one `<h1>` per page with no skipped heading levels, labelled landmarks
and navigation regions, real lists and tables, `prefers-reduced-motion` honoured, and no
interactive element that is not a real link.

**Checked manually** (re-check after layout changes — the verifier has no browser):
horizontal overflow at 375px width, keyboard tab order, and screen-reader output.

**Known gaps**, also stated publicly on `/accessibility`:

- The "Pause characters" choice is not remembered between visits, because the site stores
  nothing. The system's reduced-motion setting applies every time.
- Documentation pages inherit their content from the repository's Markdown; their wide
  tables scroll horizontally on narrow screens.
- No testing yet with VoiceOver, NVDA or JAWS by someone who uses them daily. Automated
  checks catch only a minority of real accessibility problems, and this statement should
  not imply otherwise.
- The Lodger application's own accessibility has not been assessed.

### Assets and licensing

**Fonts** — a system font stack. No font files are served, so there is no font licence to
track and no font CDN to contact.

**Images** — all artwork comes from the project's own repository and is listed on
`/credits` with the licence its manifest states.

**Software** — inventoried in [`THIRD-PARTY.md`](THIRD-PARTY.md).

### Email

**Unsubscribe links** — no email is sent and no mailing list exists. Recorded here as a
standing requirement: if one is ever added, every message needs a one-click unsubscribe
that works without logging in, and the privacy policy needs updating first.

## Open gaps

Honest list of what this work did not close.

1. **Legal identity is unfilled.** `src/lib/legal-config.ts` holds four placeholders.
   `npm run verify` fails until they are filled, so the site cannot ship this way — but
   it is not done.
2. **No legal review.** The policies are accurate about the architecture. They have not
   been reviewed by a lawyer.
3. **The repository has no `LICENSE` or `CREDITS.md`.** Not at the root, not in the
   character pack. The only licence statement anywhere is the string `CC-BY-NC-4.0`
   inside `Packs/klien/pack.json`, and the root README says "Engine: TBD".
   `Docs/PACK_FORMAT.md` §9 lists both files as required before publishing, so the
   reference pack currently fails the project's own checklist. The site handles this by
   reporting the manifest's licence as a statement from the manifest and claiming nothing
   more — but the gap is real and a public website is where it starts to matter.
4. **Some artwork was AI-assisted.** Intermediate art under the pack's `reference/`
   folders was generated with AI tooling and then re-drawn. This is noted on `/credits`,
   but full provenance belongs in the `CREDITS.md` that does not yet exist.
5. **No assistive-technology testing.** As stated above and on `/accessibility`.
