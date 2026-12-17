/**
 * Reads and renders the documents copied out of the repository by scripts/sync-docs.mjs.
 *
 * Everything here runs at build time in a Server Component. No Markdown machinery is
 * sent to the browser — the pages ship as plain HTML.
 *
 * Why remark/rehype and not MDX: the source files are ordinary GitHub Markdown written
 * for a repository, not for this site. `PACK_FORMAT.md` contains dozens of `{` sequences
 * in its JSON examples and `energy-protocol.md` contains `<tag`-shaped text. MDX would
 * try to parse those as JSX expressions and components, and the build would fail on
 * ordinary prose. Treating the files as Markdown means an author can keep writing normal
 * Markdown in `Docs/` and never learn MDX's escaping rules.
 */

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Heading, Root } from "mdast";
import type { Element as HastElement, Root as HastRoot } from "hast";
import GithubSlugger from "github-slugger";
import rehypeSlug from "rehype-slug";
import rehypeStringify from "rehype-stringify";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";

import { assetPath, publishedDocuments, type PublishedDocument } from "@/lib/site-config";

const contentDirectory = join(process.cwd(), "src", "content", "docs");

export interface DocumentHeading {
  /** Heading depth: 2 for `##`, 3 for `###`. Depth 1 is the page title. */
  depth: number;
  text: string;
  /** Anchor id, matching what rehype-slug generates for the same heading. */
  id: string;
}

export interface RenderedDocument {
  document: PublishedDocument;
  html: string;
  headings: DocumentHeading[];
}

/** All documents published to the site, in sidebar order. */
export function listDocuments(): PublishedDocument[] {
  return publishedDocuments;
}

export function findDocument(slug: string): PublishedDocument | undefined {
  return publishedDocuments.find((doc) => doc.slug === slug);
}

/**
 * Collects `##` and `###` headings for the on-page table of contents.
 *
 * Done with a line scan over the Markdown rather than by walking the rendered tree,
 * because it needs to skip fenced code blocks: `energy-protocol.md` contains shell
 * examples with `#` comments that would otherwise appear in the contents list.
 *
 * Ids come from the same GithubSlugger that rehype-slug uses, including its duplicate
 * handling, so a contents link and its heading always agree.
 */
function collectHeadings(markdown: string): DocumentHeading[] {
  const slugger = new GithubSlugger();
  const headings: DocumentHeading[] = [];
  let insideCodeFence = false;

  for (const line of markdown.split("\n")) {
    if (line.trimStart().startsWith("```")) {
      insideCodeFence = !insideCodeFence;
      continue;
    }
    if (insideCodeFence) continue;

    const match = line.match(/^(#{1,6})\s+(.+?)\s*$/);
    if (!match) continue;

    const depth = match[1].length;
    // Strip inline Markdown so the contents list reads as plain text.
    const text = match[2]
      .replace(/`([^`]+)`/g, "$1")
      .replace(/\*\*([^*]+)\*\*/g, "$1")
      .replace(/\*([^*]+)\*/g, "$1")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");

    // Slug every heading so duplicate-suffix numbering matches rehype-slug exactly,
    // even though only depth 2 and 3 are displayed.
    const id = slugger.slug(text);
    if (depth === 2 || depth === 3) {
      headings.push({ depth, text, id });
    }
  }

  return headings;
}

/**
 * Pushes every heading down one level, so `#` becomes `<h2>`.
 *
 * The page already renders the document's title as its `<h1>`. Without this, the
 * Markdown's own top-level heading produces a second `<h1>` on the same page, which
 * breaks the document outline that screen-reader users navigate by.
 *
 * Anchor ids are unaffected, because rehype-slug derives them from the heading text
 * rather than its level — so the table of contents keeps working.
 */
function remarkDemoteHeadings() {
  return (tree: Root) => {
    for (const node of tree.children) {
      // Headings are always direct children of the document root in Markdown, so a
      // full tree walk is unnecessary.
      if (node.type === "heading" && node.depth < 6) {
        node.depth = (node.depth + 1) as Heading["depth"];
      }
    }
  };
}

/**
 * Adds `rel="noopener noreferrer"` to every off-site link in a rendered document.
 *
 * Links written inside the repository's Markdown never pass through the site's
 * ExternalLink component, so they would otherwise be the one place on the site with no
 * rel attribute. These particular links do not set `target="_blank"`, so the classic
 * tabnabbing route is not open — but adding it costs nothing, closes the gap if a
 * target is ever introduced, and keeps one rule true everywhere: nothing leaves this
 * site without it.
 */
function rehypeHardenExternalLinks() {
  return (tree: HastRoot) => {
    const visit = (node: HastElement) => {
      if (node.type === "element" && node.tagName === "a") {
        const href = node.properties?.href;
        if (typeof href === "string" && /^https?:\/\//i.test(href)) {
          // hast models space-separated attribute values as arrays, not strings.
          node.properties = { ...node.properties, rel: ["noopener", "noreferrer"] };
        }
      }
      node.children?.forEach((child) => visit(child as HastElement));
    };
    visit(tree as unknown as HastElement);
  };
}

/**
 * Two repairs to what Markdown produces.
 *
 * A path starting with "/" gets the deployment's base path. next/link does that for
 * components, but nothing does it for rendered Markdown, so these links and pictures
 * worked locally and broke once the site was served from a subdirectory.
 *
 * A task-list checkbox gets a name, since GitHub's markup leaves it unlabelled.
 */
function rehypeRepairMarkdown() {
  return (tree: HastRoot) => {
    const visit = (node: HastElement) => {
      for (const name of ["href", "src"] as const) {
        const value = node.properties?.[name];
        if (typeof value === "string" && /^\/(?!\/)/.test(value)) {
          node.properties[name] = assetPath(value);
        }
      }
      if (node.tagName === "input" && node.properties?.type === "checkbox") {
        node.properties.ariaLabel = node.properties.checked ? "Done" : "Not done";
      }
      node.children?.forEach((child) => visit(child as HastElement));
    };
    visit(tree as unknown as HastElement);
  };
}

const markdownProcessor = unified()
  .use(remarkParse)
  .use(remarkGfm) // tables, strikethrough and task lists, all used by these documents
  .use(remarkDemoteHeadings)
  .use(remarkRehype)
  .use(rehypeSlug) // gives every heading an id so the contents list can link to it
  .use(rehypeHardenExternalLinks)
  .use(rehypeRepairMarkdown)
  .use(rehypeStringify);

/** Renders one synced document to HTML, with its table of contents. */
export async function renderDocument(slug: string): Promise<RenderedDocument> {
  const document = findDocument(slug);
  if (!document) {
    throw new Error(`No published document with slug "${slug}"`);
  }

  const markdown = await readFile(join(contentDirectory, `${slug}.md`), "utf8");
  const file = await markdownProcessor.process(markdown);

  return {
    document,
    html: String(file),
    headings: collectHeadings(markdown),
  };
}
