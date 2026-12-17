# Production baseline — 2026-10-02

Measured before the Pixel Shelf redesign. This is a baseline, not a production
capacity certification. No application source, dependency versions, or deployment
configuration were changed during measurement.

## Environment and evidence

- Local macOS 27.0.1, arm64; Node 26.8.1; npm 11.19.0.
- Next.js 16.3.5; React 19.2.8; Chrome 153.0.8010.50.
- Isolated measurement tools: Playwright 1.63.0 and Lighthouse 13.5.0,
  installed outside the project. The site's dependency lockfile is unchanged.
- Git HEAD: `938b4f397024b829d50f989fb05d5e4686ae75db`. The site and its deployment
  workflow are untracked, so this commit alone does not reproduce the baseline.
  Source SHA-256 hashes accompany the evidence.
- Reports, logs, tool lockfile, measurement scripts, source hashes and screenshots:
  [`build/baseline-2026-10-02/`](build/baseline-2026-10-02/). This directory is
  gitignored; archive it separately if evidence must survive a clean checkout.

The browser ran against a copy of the production export served on localhost with
gzip for text resources and `Cache-Control: no-store`. This is a controlled cold-load
baseline, not the future CDN's caching, compression, regional latency or TLS behaviour.
The helper server's 404 behaviour likewise does not establish the production host's
configuration. No load test or real-user measurement was performed.

## Build and content checks

| Check | Result |
|---|---|
| Root-path production build | Pass; build reports 19 generated pages |
| TypeScript | Pass |
| ESLint | Pass |
| Root-path output verification | Fails only `legal-identity`: 19 HTML files contain unfilled details |
| `/lodger` production build | Pass |
| `/lodger` output verification | Fails `legal-identity` and one `internal-links` check |
| Dependency audit | One critical advisory against installed Next.js |

The base-path failure is in `/docs/pack-format/`: its link to
`/docs/energy-protocol/` omits `/lodger`. This contradicts the older status document's
claim that the production configuration is clean.

The audit reports `GHSA-vcvr-r3jv-pc5j`, “Next.js: Remote Code Execution in next/og
ImageResponse,” affecting the installed 16.3.5. It identifies 16.3.8 as an available
non-major upgrade. No `next/og` or `ImageResponse` usage was found in `src/`, and the
deployment is a static export; the audit result is not proof that this site's visitors
can exploit that server-side feature. Upgrade and re-audit before launch rather than
silently suppressing the finding. See the saved `audit.json` for the exact registry result.

Other confirmed observations:

- Norn still declares `LicenseRef-Norn-Review-Pending` and is included in the gallery.
- The GitHub repository lookup already has a five-second timeout and graceful failure;
  it does not need to be added again.
- Existing CI uses Node 22, whereas this local measurement used Node 26.8.1. A clean
  install/build under the CI version remains a release check.

## Browser baseline

All 18 directory routes (including `/404/`) were opened at **375 × 900** and
**1440 × 900**, for 36 checks. These viewport checks used desktop Chromium with DPR 1,
not physical phones. Across those visits:

- No console errors, uncaught JavaScript errors, or external resource requests observed.
- One H1 per page; first keyboard focus was the skip link on every route.
- Homepage skip-link activation moved focus to `main-content`.
- Client navigation from the homepage to Docs worked.
- No broken loaded images were detected. Five screenshot routes were also scrolled
  end-to-end to load lazy images, then checked and captured at both widths.
- Reduced-motion homepage requested four still GIFs and no animated GIFs after scrolling.
- All desktop routes fit the viewport. Three routes overflow at 375px:

| Route | Document width | Observed contributor |
|---|---:|---|
| `/legal/imprint/` | 384px | Unbroken repository URL |
| `/docs/reference-audit/` | 393px | Inline `Packs/klien/reference/klien.png` |
| `/docs/pack-format/` | 401px | Inline linked fixture path |

Long code inside deliberately scrollable blocks is not itself a page-overflow failure.
The browser findings and offending elements are saved in `browser.json` and
`followup.json`. Full-page screenshots use reduced-motion stills for stable comparison.
This is not a complete keyboard or assistive-technology audit; Safari, Firefox, zoom,
and VoiceOver were not tested in this baseline.

## Homepage performance

Three sequential Lighthouse mobile runs against the same root-path export. Default
simulated throttling: 150ms RTT, 1,638.4 Kbps throughput, 4× CPU slowdown; emulated
412 × 823 viewport at DPR 1.75. Browser walkthroughs and builds were not running
concurrently with these measurements.

| Metric | Run 1 | Run 2 | Run 3 | Median / target |
|---|---:|---:|---:|---|
| Performance score | 95 | 97 | 97 | **97**, target ≥95 |
| Largest Contentful Paint | 2.881s | 2.604s | 2.601s | **2.604s**, misses ≤2.5s |
| Cumulative Layout Shift | 0 | 0 | 0 | **0**, target ≤0.1 |
| Total Blocking Time | 0ms | 0ms | 0ms | **0ms**; not a field INP measurement |
| Lighthouse total transfer | 401.7 KiB | 402.5 KiB | 404.3 KiB | **402.5 KiB** |

The separate initial-viewport Playwright measurements found **136,869 bytes
(133.7 KiB) of compressed JavaScript**, versus the proposed 150 KB budget. Encoded
HTML plus requested resource bodies totalled 248,397 bytes on the narrow viewport and
289,728 on desktop. These include automatic link prefetches and nearby lazy images;
they are not a count of only visible pixels. Lighthouse's resource total differs because
its viewport, audit actions and request timing differ. Both remain below the proposed
1 MB homepage transfer budget.

The entire export contains **159 files, 3,336,150 bytes (3.18 MiB)**. This is disk size,
not bytes downloaded on a page visit.

Lighthouse identifies missing explicit dimensions on the two proof images, image
delivery opportunities, unused JavaScript, legacy JavaScript and render-blocking CSS.
Its estimated byte savings are opportunities to investigate, not measured savings from
an implemented fix. The first run's LCP element was the hero description paragraph,
so optimizing only the hero animation would not directly address that result.

Two representative routes received one additional mobile Lighthouse run each (not
three-run medians):

| Route | Performance | LCP | Accessibility | Finding |
|---|---:|---:|---:|---|
| `/docs/pack-format/` | 98 | 2.303s | 95 | Rendered Markdown task-list checkboxes lack labels |
| `/packs/` | 99 | 2.075s | 98 | Character card H3 skips a heading level below the page H1 |

Both had zero CLS and zero Total Blocking Time. Homepage accessibility scored 100 in
all three runs, but that does not establish site-wide accessibility. All five reports
scored 100 for the automated best-practices and SEO categories; those scores do not
validate licensing, legal identity, domain setup or a complete security review.
The back/forward-cache diagnostic is affected by this helper server's `no-store`
policy; reassess it against real production headers rather than treating it as a
confirmed application defect.

## Work this baseline adds to the implementation

1. Upgrade affected framework dependencies and validate under the pinned CI toolchain.
2. Fix the published Markdown link's base-path handling.
3. Fix long inline paths/URLs on the three narrow layouts.
4. Label rendered task-list checkboxes and make card heading levels fit their page.
5. Add dimensions to proof images and investigate the measured LCP bottleneck.
6. Track compressed JavaScript and media cost while introducing Pixel Shelf.
7. Keep the existing no-external-resources and reduced-motion behaviour covered.
8. Fill legal details and resolve/exclude Norn before production publication.
9. Repeat deployed measurements, caching/header checks and a scoped traffic test once
   the production host is configured. Local scores do not establish traffic capacity.

## Reproduction

From `site/`, run `npm run build`, `npm run typecheck`, `npm run lint`, and
`npm run verify`. Then repeat build and verification with
`NEXT_PUBLIC_BASE_PATH=/lodger`. Record the expected failures above rather than
weakening the verifier.

For performance, serve a root-path production export with the saved server helper and
run the isolated Lighthouse CLI three times sequentially:

```sh
lighthouse http://127.0.0.1:4337/ --chrome-flags='--headless' \
  --only-categories=performance,accessibility,best-practices,seo \
  --output=json --output=html --output-path=./lighthouse-mobile-1
```

Use the recorded tool versions and inspect each report's `configSettings` before
comparing results. The saved helper scripts contain this machine's absolute paths;
adjust those paths on another machine. Keep build/browser work out of timed runs.
