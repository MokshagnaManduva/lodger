# Third-party inventory

Everything this site depends on, and what reaches a visitor.

**Nothing in this list is served to a visitor's browser as a third-party resource.**
Every package below runs on the build machine. What visitors receive is HTML, CSS and a
small amount of first-party JavaScript generated from these, served from the same origin
as the page.

Verified rather than asserted: `scripts/verify-build.mjs` fails the build if any page in
the output references a script, stylesheet, image, font or frame from another origin.

## Direct dependencies

### Runtime — compiled into the built site

| Package | Version | Licence | Why it is here |
|---|---|---|---|
| `next` | 16.3.5 | MIT | The framework. Used in static-export mode |
| `react` | 19.2.8 | MIT | Rendering, at build time |
| `react-dom` | 19.2.8 | MIT | Rendering, at build time |
| `unified` | ^11.0.5 | MIT | Pipeline that turns the repository's Markdown into HTML |
| `remark-parse` | ^11.0.0 | MIT | Parses Markdown |
| `remark-gfm` | ^4.0.1 | MIT | GitHub Markdown extensions — tables and task lists, both used by `Docs/` |
| `remark-rehype` | ^11.1.2 | MIT | Markdown syntax tree to HTML syntax tree |
| `rehype-slug` | ^6.0.0 | MIT | Gives headings ids so the table of contents can link to them |
| `rehype-stringify` | ^10.0.1 | MIT | HTML tree to HTML text |
| `github-slugger` | ^2.0.0 | ISC | Generates the same heading ids as `rehype-slug`, so the contents list and the headings always agree |

### Build-time only — never part of the output

| Package | Version | Licence | Why it is here |
|---|---|---|---|
| `typescript` | ^5 | Apache-2.0 | Type checking |
| `tailwindcss` | ^4 | MIT | Styling; its `@theme` block is the site's token layer |
| `@tailwindcss/postcss` | ^4 | MIT | Tailwind's PostCSS plugin |
| `eslint` | ^9 | MIT | Linting |
| `eslint-config-next` | 16.3.5 | MIT | Next's lint rules |
| `@types/node`, `@types/react`, `@types/react-dom` | — | MIT | Type definitions |

All licences are permissive (MIT, ISC, Apache-2.0) and compatible with this use. 368
packages are installed in total once transitive dependencies are resolved; the full tree
is in `package-lock.json`.

## Deliberately not used

Choices worth recording, because each was considered and rejected for a reason.

**A font service (Google Fonts or similar).** The site uses a system font stack instead.
A hosted font makes every visitor's browser contact a third party and disclose their IP
address on every page load, which would break the privacy claim and fail the
no-external-subresources check. It would also add a licence to track. See
`ARCHITECTURE.md` for how to self-host a font if the design needs one.

**Analytics of any kind.** Including self-hosted, cookieless options. Nothing is measured
about visitors.

**`rehype-pretty-code` / Shiki for syntax highlighting.** It inlines its own theme
colours directly into the HTML, which would route around the token layer and leave code
blocks unaffected by a redesign. It would also add a substantial dependency for prose
documents that are mostly text and JSON. Code blocks are styled from tokens instead.

**`next/image`.** With static export image optimisation is disabled, so it would add a
component wrapper and give nothing back. The images here are tiny pixel art that must be
scaled with nearest-neighbour. Plain `<img>` is used, and `verify-build.mjs` enforces the
`alt` attribute that `next/image` would have encouraged.

**An analytics-free CDN, error tracker, chat widget, embedded video, or social embed.**
None is present. Each would be a third-party request.

## Services

| Service | Role | What it receives |
|---|---|---|
| GitHub Pages | Hosts the static files | Ordinary web-server request data: IP address, user agent, requested path. Governed by GitHub's privacy statement. We have no access to these logs |
| GitHub Actions | Builds and deploys | Repository contents |
| GitHub REST API | Star count, **at build time only** | A request from the build machine. No visitor data. If it fails, the build continues without the number |

Next.js build telemetry is disabled locally and set to off in the deploy workflow via
`NEXT_TELEMETRY_DISABLED: "1"`.

## Content and artwork

All artwork on the site comes from this repository — the character preview images, the
sprite atlases the animations play from, and the measurement screenshots. Each character states its own
licence in its manifest, shown on its gallery page and on `/credits`.

Atlases are published byte for byte as the pack ships them.

No typeface is shipped. The site uses the system font stack, so there is no font file
and no font licence to track. If that changes, record the face and its licence here and
on `/credits` — `ARCHITECTURE.md` has the self-hosting procedure.

Note the gap recorded in [`COMPLIANCE.md`](COMPLIANCE.md): the repository does not yet
contain `LICENSE` or `CREDITS.md` files, so the only licence statement for the artwork is
the string inside the pack manifest. The site reports that string as a claim from the
manifest and makes no stronger statement.

## Keeping this current

Update this file whenever a dependency is added or removed. `/credits` generates its
software list from `package.json` automatically, so that page cannot go stale — but the
reasoning above is written by hand and can.

```bash
npm ls --depth=0        # direct dependencies
npm audit               # known vulnerabilities
```
