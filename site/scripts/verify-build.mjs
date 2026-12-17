/**
 * Post-build verification.
 *
 * Run with `npm run verify` after `npm run build`. The deploy workflow runs it too, so
 * a site that fails these checks is never published.
 *
 * Most of this file exists to make the site's promises checkable rather than merely
 * stated. "We set no cookies" and "every image has alt text" are easy to write on a
 * policy page and easy to stop being true six commits later. Each check below turns one
 * of those sentences into something that fails loudly.
 *
 * Every check is independent and all of them run, so one failure does not hide the
 * others. The exit code is non-zero if any failed.
 */

import { readFile, readdir, access } from "node:fs/promises";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const siteRoot = join(scriptDir, "..");
const outDir = join(siteRoot, "out");

/** Routes that must exist. A missing one means a page silently stopped building. */
const requiredRoutes = [
  "index.html",
  "404.html",
  "docs/pack-format/index.html",
  "packs/index.html",
  "legal/privacy/index.html",
  "legal/terms/index.html",
  "legal/cookies/index.html",
  "legal/refunds/index.html",
  "legal/imprint/index.html",
  "legal/data-request/index.html",
  "credits/index.html",
  "accessibility/index.html",
];

/**
 * Colour pairs that carry text, checked against WCAG 2.2 AA.
 *
 * Token names refer to variables in src/app/globals.css; the values are read from that
 * file rather than duplicated here, so changing a colour changes what is checked.
 */
const contrastPairs = [
  { foreground: "ink", background: "page", minimum: 4.5, use: "body text on the page" },
  { foreground: "ink", background: "surface", minimum: 4.5, use: "body text on a card" },
  { foreground: "ink", background: "note", minimum: 4.5, use: "text in a callout" },
  {
    foreground: "ink-muted",
    background: "page",
    minimum: 4.5,
    use: "secondary text on the page",
  },
  {
    foreground: "ink-muted",
    background: "surface",
    minimum: 4.5,
    use: "secondary text on a card",
  },
  { foreground: "accent", background: "page", minimum: 4.5, use: "links on the page" },
  { foreground: "accent", background: "surface", minimum: 4.5, use: "links on a card" },
  { foreground: "accent", background: "note", minimum: 4.5, use: "links in a callout" },
  {
    foreground: "ink-muted",
    background: "note",
    minimum: 4.5,
    use: "secondary text in the footer and callouts",
  },
  {
    foreground: "ink",
    background: "gold-light",
    minimum: 4.5,
    use: "a hovered button and the current page in the docs menu",
  },
  {
    foreground: "ink",
    background: "surface-sunken",
    minimum: 4.5,
    use: "inline code",
  },
  {
    foreground: "ink-muted",
    background: "surface-sunken",
    minimum: 4.5,
    use: "secondary text on a sunken panel",
  },

  // The night band. It inverts, so none of the pairs above say anything about it, and
  // an unreadable dark section fails just as hard as an unreadable light one.
  {
    foreground: "night-ink",
    background: "night",
    minimum: 4.5,
    use: "body text on the night band",
  },


  // Gold is a fill, never text on cream, which is why no pair puts it on `page`. Where
  // it is a background, the ink on top is checked.
  {
    foreground: "ink",
    background: "gold",
    minimum: 4.5,
    use: "text on a primary button and the closing section",
  },
  {
    foreground: "ink",
    background: "taupe",
    minimum: 4.5,
    use: "the words on the front of the shelf",
  },
];

const failures = [];
const notes = [];

function fail(check, message) {
  failures.push({ check, message });
}

function note(message) {
  notes.push(message);
}

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

/** Every file under `out`, as paths relative to it. */
async function collectFiles(directory, base = directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const full = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectFiles(full, base)));
    } else {
      files.push(relative(base, full));
    }
  }

  return files;
}

// --------------------------------------------------------------------------
// Check: every expected page was emitted
// --------------------------------------------------------------------------
async function checkRoutes() {
  for (const route of requiredRoutes) {
    if (!(await exists(join(outDir, route)))) {
      fail("routes", `expected page missing from the build: out/${route}`);
    }
  }
}

// --------------------------------------------------------------------------
// Check: .nojekyll is present
//
// GitHub Pages runs Jekyll by default, and Jekyll ignores directories beginning with an
// underscore. Next puts every stylesheet and script in `_next/`. Without this file the
// site deploys "successfully" and then loads with no styling and no JavaScript, which is
// a confusing failure to debug after the fact.
// --------------------------------------------------------------------------
async function checkNoJekyll() {
  if (!(await exists(join(outDir, ".nojekyll")))) {
    fail(
      "nojekyll",
      "out/.nojekyll is missing — GitHub Pages would drop the _next/ directory and " +
        "serve an unstyled site. It should be committed at site/public/.nojekyll.",
    );
  }
}

// --------------------------------------------------------------------------
// Check: no browser storage anywhere in the published site
//
// This is what makes the cookie policy verifiable. If anything ever introduces a cookie,
// localStorage or sessionStorage, this fails and the policy has to be updated before the
// site can deploy.
// --------------------------------------------------------------------------
async function checkNoBrowserStorage(files) {
  const storagePatterns = [
    /document\s*\.\s*cookie/,
    /localStorage/,
    /sessionStorage/,
    /indexedDB/,
  ];

  const scannable = files.filter((f) => f.endsWith(".js") || f.endsWith(".html"));

  for (const file of scannable) {
    const contents = await readFile(join(outDir, file), "utf8");

    for (const pattern of storagePatterns) {
      if (pattern.test(contents)) {
        fail(
          "no-browser-storage",
          `out/${file} references ${pattern.source} — the site claims on ` +
            "/legal/cookies that it stores nothing in the browser. Either remove the " +
            "storage use, or update the cookie policy and add a consent flow first " +
            "(see src/lib/consent.ts).",
        );
        break;
      }
    }
  }
}

// --------------------------------------------------------------------------
// Check: nothing is loaded from a third-party server
//
// Links a reader can choose to follow are fine. Subresources are not: a script, stylesheet,
// image, font or iframe pulled from another origin makes every visitor's browser contact
// a third party and disclose their IP address, whether they wanted to or not.
// --------------------------------------------------------------------------
async function checkNoExternalSubresources(files) {
  const htmlFiles = files.filter((file) => file.endsWith(".html"));
  // Matches src=, and href= only on <link>, so ordinary <a href> links are not flagged.
  const subresourcePattern =
    /(?:\bsrc\s*=\s*["']|<link\b[^>]*?\bhref\s*=\s*["'])(https?:)?\/\/([^"'/]+)/gi;

  for (const file of htmlFiles) {
    const contents = await readFile(join(outDir, file), "utf8");

    for (const match of contents.matchAll(subresourcePattern)) {
      const host = match[2];
      fail(
        "no-external-subresources",
        `out/${file} loads a subresource from ${host}. The site states that it makes ` +
          "no third-party requests; inline or self-host this asset instead.",
      );
    }
  }
}

// --------------------------------------------------------------------------
// Check: every image has an alt attribute
//
// An image with no alt attribute is announced by some screen readers as its filename,
// which is worse than useless. alt="" is valid and correct for decorative images, so an
// empty value passes — a missing attribute does not.
// --------------------------------------------------------------------------
async function checkImageAltText(files) {
  const htmlFiles = files.filter((file) => file.endsWith(".html"));

  for (const file of htmlFiles) {
    const contents = await readFile(join(outDir, file), "utf8");

    for (const match of contents.matchAll(/<img\b[^>]*>/gi)) {
      if (!/\balt\s*=/i.test(match[0])) {
        fail(
          "image-alt-text",
          `out/${file} has an <img> with no alt attribute: ${match[0].slice(0, 120)}`,
        );
      }
    }
  }
}

// --------------------------------------------------------------------------
// Check: internal links resolve to a file that exists
//
// This is the check that catches basePath mistakes, which are invisible locally and
// break every link and image once the site is deployed to a subdirectory.
// --------------------------------------------------------------------------
async function checkInternalLinks(files) {
  const htmlFiles = files.filter((file) => file.endsWith(".html"));
  const present = new Set(files.map((file) => file.replace(/\\/g, "/")));
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  const reported = new Set();

  for (const file of htmlFiles) {
    const contents = await readFile(join(outDir, file), "utf8");

    for (const match of contents.matchAll(/\b(?:href|src)\s*=\s*["'](\/[^"'#?]*)/gi)) {
      let target = match[1];

      // Strip the deployment base path, since files on disk do not include it.
      if (basePath && target.startsWith(basePath)) {
        target = target.slice(basePath.length) || "/";
      } else if (basePath) {
        const key = `${file} -> ${target}`;
        if (!reported.has(key)) {
          reported.add(key);
          fail(
            "internal-links",
            `out/${file} links to ${target}, which is missing the base path ` +
              `"${basePath}". Use assetPath() from src/lib/site-config.ts for raw ` +
              "asset URLs — next/link applies the base path, a plain src attribute " +
              "does not.",
          );
        }
        continue;
      }

      // Turn a URL path into the file(s) that could serve it. "/" is the root
      // index, "/docs/" is docs/index.html, "/proof/x.png" is itself.
      const trimmed = target.replace(/^\//, "").replace(/\/$/, "");
      const candidates =
        trimmed === ""
          ? ["index.html"]
          : [trimmed, `${trimmed}/index.html`];

      if (!candidates.some((candidate) => present.has(candidate))) {
        const key = `${file} -> ${target}`;
        if (!reported.has(key)) {
          reported.add(key);
          fail("internal-links", `out/${file} links to ${target}, which does not exist.`);
        }
      }
    }
  }
}

// --------------------------------------------------------------------------
// Check: no forms without a consent control
//
// There are no forms today. This exists so that adding one without thinking about
// consent is caught immediately, rather than becoming a privacy problem nobody noticed.
// --------------------------------------------------------------------------
async function checkFormConsent(files) {
  const htmlFiles = files.filter((file) => file.endsWith(".html"));

  for (const file of htmlFiles) {
    const contents = await readFile(join(outDir, file), "utf8");

    for (const match of contents.matchAll(/<form\b[\s\S]*?<\/form>/gi)) {
      const form = match[0];
      const hasConsentCheckbox = /type\s*=\s*["']checkbox["']/i.test(form);
      const linksToPolicy = /href\s*=\s*["'][^"']*\/legal\/privacy/i.test(form);

      if (!hasConsentCheckbox || !linksToPolicy) {
        fail(
          "form-consent",
          `out/${file} contains a form without both an unchecked consent control and ` +
            "a link to the privacy policy. Any form that collects personal data needs " +
            "both, and the privacy policy needs updating to describe what it collects.",
        );
      }

      if (/checked\b/i.test(form)) {
        fail(
          "form-consent",
          `out/${file} contains a form with a pre-checked control. Consent must never ` +
            "be pre-selected.",
        );
      }
    }
  }
}

// --------------------------------------------------------------------------
// Check: legal identity has been filled in
//
// The policy pages are substantively complete, but they name an operator, an address, a
// contact and a jurisdiction. Publishing them with placeholders would put a page of
// invented business details on the internet, which is worse than having no page.
// --------------------------------------------------------------------------
async function checkLegalIdentity(files) {
  const marker = "TODO_FILL_BEFORE_LAUNCH";
  const affected = [];

  for (const file of files.filter((f) => f.endsWith(".html"))) {
    const contents = await readFile(join(outDir, file), "utf8");
    if (contents.includes(marker) || contents.includes("[not yet provided]")) {
      affected.push(file);
    }
  }

  if (affected.length > 0) {
    fail(
      "legal-identity",
      `${affected.length} page(s) still show unfilled legal details, including ` +
        `out/${affected[0]}. Fill in operatorName, operatorAddress, contactEmail and ` +
        "jurisdiction in src/lib/legal-config.ts before deploying.",
    );
  }
}

// --------------------------------------------------------------------------
// Check: every page carries its browser-side hardening
//
// The host cannot send security headers, so these live in the document itself. That
// makes them easy to lose silently — a change to the root layout would drop them from
// every page at once with no visible symptom. Each was confirmed working against a
// hostile page; these assertions are what stop them regressing.
// --------------------------------------------------------------------------
async function checkSecurityHardening(files) {
  const htmlFiles = files.filter((file) => file.endsWith(".html"));

  const requiredDirectives = [
    "default-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ];

  for (const file of htmlFiles) {
    const contents = await readFile(join(outDir, file), "utf8");
    // The emitted HTML escapes the quotes inside the meta content attribute.
    const unescaped = contents.replace(/&#x27;/g, "'").replace(/&quot;/g, '"');

    if (!unescaped.includes('http-equiv="Content-Security-Policy"')) {
      fail("security-hardening", `out/${file} has no Content-Security-Policy meta tag.`);
      continue;
    }

    for (const directive of requiredDirectives) {
      if (!unescaped.includes(directive)) {
        fail(
          "security-hardening",
          `out/${file} is missing the CSP directive "${directive}".`,
        );
      }
    }

    if (!contents.includes('name="referrer"')) {
      fail("security-hardening", `out/${file} has no referrer policy meta tag.`);
    }

    // The frame guard. Without it the page can be embedded in a scam site and
    // overlaid — confirmed by building an attacker page and doing exactly that.
    if (!contents.includes("data-framed")) {
      fail(
        "security-hardening",
        `out/${file} does not include the frame guard (see ` +
          "src/components/layout/FrameGuard.tsx). Framing protection would be lost.",
      );
    }
  }

  // The guard only sets an attribute; the stylesheet does the hiding. Losing the rule
  // would leave the attribute set and the page fully visible inside the frame.
  const cssFiles = files.filter((file) => file.endsWith(".css"));
  const anyCssHasRule = await Promise.all(
    cssFiles.map(async (file) =>
      (await readFile(join(outDir, file), "utf8")).includes("data-framed"),
    ),
  );

  if (!anyCssHasRule.some(Boolean)) {
    fail(
      "security-hardening",
      "no stylesheet contains the html[data-framed] rule. The frame guard sets an " +
        "attribute but nothing hides the page, so framing protection is inert.",
    );
  }
}

// --------------------------------------------------------------------------
// Check: nothing links off-site without rel="noopener noreferrer"
//
// Covers links inside rendered Markdown as well as component-built ones — the Markdown
// path does not go through the ExternalLink component and was initially missing this.
// --------------------------------------------------------------------------
async function checkExternalLinkRel(files) {
  const htmlFiles = files.filter((file) => file.endsWith(".html"));

  for (const file of htmlFiles) {
    const contents = await readFile(join(outDir, file), "utf8");

    for (const match of contents.matchAll(/<a\b[^>]*href="https?:\/\/[^"]*"[^>]*>/gi)) {
      const anchor = match[0];
      if (!/rel="[^"]*noopener/i.test(anchor) || !/rel="[^"]*noreferrer/i.test(anchor)) {
        fail(
          "external-link-rel",
          `out/${file} links off-site without rel="noopener noreferrer": ` +
            `${anchor.slice(0, 120)}`,
        );
      }
    }
  }
}

// --------------------------------------------------------------------------
// Check: colour contrast meets WCAG AA
// --------------------------------------------------------------------------

/** Relative luminance, per the WCAG 2.x definition. */
function relativeLuminance(hex) {
  const value = hex.replace("#", "");
  const channels = [0, 2, 4].map((offset) => {
    const component = parseInt(value.slice(offset, offset + 2), 16) / 255;
    return component <= 0.03928
      ? component / 12.92
      : ((component + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(foreground, background) {
  const a = relativeLuminance(foreground);
  const b = relativeLuminance(background);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}

async function checkColourContrast() {
  const css = await readFile(join(siteRoot, "src", "app", "globals.css"), "utf8");
  const tokens = new Map();

  for (const match of css.matchAll(/--color-([a-z-]+):\s*(#[0-9a-fA-F]{6})/g)) {
    tokens.set(match[1], match[2]);
  }

  for (const pair of contrastPairs) {
    const foreground = tokens.get(pair.foreground);
    const background = tokens.get(pair.background);

    if (!foreground || !background) {
      fail(
        "colour-contrast",
        `cannot check ${pair.foreground} on ${pair.background}: one of those colour ` +
          "tokens is missing from globals.css.",
      );
      continue;
    }

    const ratio = contrastRatio(foreground, background);

    if (ratio < pair.minimum) {
      fail(
        "colour-contrast",
        `${pair.use}: ${pair.foreground} (${foreground}) on ${pair.background} ` +
          `(${background}) is ${ratio.toFixed(2)}:1, below the required ` +
          `${pair.minimum}:1.`,
      );
    } else {
      note(`contrast ok — ${pair.use}: ${ratio.toFixed(2)}:1`);
    }
  }
}

// --------------------------------------------------------------------------
// Check: the two published-document lists agree
//
// sync-docs.mjs cannot import the TypeScript config, so it keeps its own copy of the
// list. This is what stops the copies drifting apart.
// --------------------------------------------------------------------------
async function checkPublishedDocumentLists() {
  const script = await readFile(join(scriptDir, "sync-docs.mjs"), "utf8");
  const config = await readFile(
    join(siteRoot, "src", "lib", "site-config.ts"),
    "utf8",
  );

  const slugsIn = (source) =>
    new Set([...source.matchAll(/slug:\s*["']([a-z0-9-]+)["']/g)].map((m) => m[1]));

  const scriptSlugs = slugsIn(script);
  const configSlugs = slugsIn(config);

  for (const slug of scriptSlugs) {
    if (!configSlugs.has(slug)) {
      fail(
        "document-lists",
        `"${slug}" is synced by scripts/sync-docs.mjs but not listed in ` +
          "src/lib/site-config.ts, so it will never be rendered.",
      );
    }
  }

  for (const slug of configSlugs) {
    if (!scriptSlugs.has(slug)) {
      fail(
        "document-lists",
        `"${slug}" is listed in src/lib/site-config.ts but not synced by ` +
          "scripts/sync-docs.mjs, so its page will fail to build.",
      );
    }
  }
}

// --------------------------------------------------------------------------

async function main() {
  if (!(await exists(outDir))) {
    console.error("verify-build: no out/ directory. Run `npm run build` first.");
    process.exit(1);
  }

  const files = await collectFiles(outDir);

  await checkRoutes();
  await checkNoJekyll();
  await checkNoBrowserStorage(files);
  await checkNoExternalSubresources(files);
  await checkImageAltText(files);
  await checkInternalLinks(files);
  await checkFormConsent(files);
  await checkLegalIdentity(files);
  await checkSecurityHardening(files);
  await checkExternalLinkRel(files);
  await checkColourContrast();
  await checkPublishedDocumentLists();

  for (const line of notes) {
    console.log(`  ${line}`);
  }

  console.log(`\nverify-build: scanned ${files.length} files in out/.`);

  if (failures.length === 0) {
    console.log("verify-build: all checks passed.");
    return;
  }

  const byCheck = new Map();
  for (const failure of failures) {
    if (!byCheck.has(failure.check)) byCheck.set(failure.check, []);
    byCheck.get(failure.check).push(failure.message);
  }

  console.error(`\nverify-build: ${failures.length} problem(s) found.\n`);
  for (const [check, messages] of byCheck) {
    console.error(`[${check}]`);
    for (const message of messages) {
      console.error(`  - ${message}`);
    }
    console.error("");
  }

  process.exit(1);
}

main().catch((error) => {
  console.error(`verify-build failed to run: ${error.stack ?? error.message}`);
  process.exit(1);
});
