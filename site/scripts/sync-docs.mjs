/**
 * Copies published documents out of the repository's `Docs/` directory into the site.
 *
 * Runs automatically before every build (see the `prebuild` script), and can be run on
 * its own with `npm run sync:docs`.
 *
 * Why copy rather than import directly: the site is a static export, and reading files
 * from outside the project root at build time works but makes the dependency invisible.
 * Copying makes it explicit, lets us rewrite links on the way in, and means the docs
 * pages read from one predictable place. The destination is gitignored, so there is
 * never a second committed copy that can drift from `Docs/`.
 *
 * The repository's Markdown stays the single source of truth. Never edit the copies.
 */

import { readFile, writeFile, mkdir, rm, copyFile, access } from "node:fs/promises";
import { join, dirname, basename, posix } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const siteRoot = join(scriptDir, "..");
const repoRoot = join(siteRoot, "..");
const docsSource = join(repoRoot, "Docs");
const docsDestination = join(siteRoot, "src", "content", "docs");
const imageDestination = join(siteRoot, "public", "proof");

const repoUrl = "https://github.com/MokshagnaManduva/lodger";

/**
 * Mirrors `publishedDocuments` in src/lib/site-config.ts.
 *
 * This is duplicated because the script is plain ESM run by node before the TypeScript
 * build exists, so it cannot import the .ts module. The verify step checks the two
 * lists agree, which is what keeps the duplication honest.
 */
const publishedDocuments = [
  { sourceFile: "PACK_FORMAT.md", slug: "pack-format" },
];

/** Images referenced from the published documents, copied into public/proof/. */
const publishedImages = [];

/** Maps a repository path to the site route that publishes it, if any. */
function siteRouteForRepoPath(repoPath) {
  const filename = basename(repoPath);
  const match = publishedDocuments.find((doc) => doc.sourceFile === filename);
  return match ? `/docs/${match.slug}/` : null;
}

/**
 * Rewrites links so they work on the website.
 *
 * Three cases:
 *   - a link to a document we publish  -> the site route for it
 *   - a link to an image we copy       -> its path under /proof/
 *   - anything else in the repository  -> a GitHub URL, because it is not on the site
 *
 * Without this, every cross-reference in the docs would 404. `PACK_FORMAT.md` alone
 * links to CLAUDE.md, the schema and several sibling documents.
 */
function rewriteLinks(markdown) {
  return markdown.replace(
    /\]\(([^)]+)\)/g,
    (whole, target) => {
      // Leave absolute URLs and in-page anchors alone.
      if (/^(https?:|mailto:|#)/.test(target)) return whole;

      const [path, hash = ""] = target.split("#");
      const anchor = hash ? `#${hash}` : "";
      const cleaned = path.replace(/^\.\//, "");

      if (publishedImages.includes(basename(cleaned))) {
        return `](/proof/${basename(cleaned)}${anchor})`;
      }

      const route = siteRouteForRepoPath(cleaned);
      if (route) return `](${route}${anchor})`;

      // Links in these documents are written relative to the Docs/ directory, so
      // resolve them against it before building a GitHub URL. Joining without
      // normalising leaves the "../" in the URL — "/blob/main/../Schema/x" — which
      // GitHub 404s. Verified: the normalised form returns 200, the raw one 404s.
      const repoPath = posix.normalize(posix.join("Docs", cleaned));
      return `](${repoUrl}/blob/main/${repoPath}${anchor})`;
    },
  );
}

/** Reads the first `# Heading` as the document title. */
function extractTitle(markdown, fallback) {
  const match = markdown.match(/^#\s+(.+)$/m);
  return match ? match[1].trim() : fallback;
}

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function syncDocs() {
  // Start clean so a document removed from the allowlist disappears from the site.
  await rm(docsDestination, { recursive: true, force: true });
  await rm(imageDestination, { recursive: true, force: true });
  await mkdir(docsDestination, { recursive: true });
  if (publishedImages.length > 0) await mkdir(imageDestination, { recursive: true });

  const index = [];

  for (const doc of publishedDocuments) {
    const sourcePath = join(docsSource, doc.sourceFile);

    if (!(await exists(sourcePath))) {
      throw new Error(
        `sync-docs: ${doc.sourceFile} is listed as published but does not exist at ` +
          `${sourcePath}. Either add the file or remove it from the published list ` +
          `in this script and in src/lib/site-config.ts.`,
      );
    }

    const raw = await readFile(sourcePath, "utf8");
    const rewritten = rewriteLinks(raw);

    await writeFile(join(docsDestination, `${doc.slug}.md`), rewritten, "utf8");

    index.push({
      slug: doc.slug,
      sourceFile: doc.sourceFile,
      title: extractTitle(raw, doc.slug),
    });

    console.log(`sync-docs: ${doc.sourceFile} -> src/content/docs/${doc.slug}.md`);
  }

  for (const image of publishedImages) {
    const sourcePath = join(docsSource, image);
    if (await exists(sourcePath)) {
      await copyFile(sourcePath, join(imageDestination, image));
      console.log(`sync-docs: ${image} -> public/proof/${image}`);
    } else {
      // Not fatal: a document may reference an image that has not been committed yet.
      console.warn(`sync-docs: warning, referenced image not found: ${image}`);
    }
  }

  await writeFile(
    join(docsDestination, "index.json"),
    `${JSON.stringify(index, null, 2)}\n`,
    "utf8",
  );

  console.log(`sync-docs: ${index.length} document(s) synced.`);
}

syncDocs().catch((error) => {
  console.error(`sync-docs failed: ${error.message}`);
  process.exit(1);
});
