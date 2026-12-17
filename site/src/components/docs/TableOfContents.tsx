import type { DocumentHeading } from "@/lib/docs";

/**
 * On-page contents list for a document.
 *
 * These documents are long — the pack format specification runs to several hundred
 * lines — so a way to see the shape of a page and jump within it matters more here than
 * on any other part of the site.
 *
 * It renders nothing when there are too few headings to be worth the space.
 */

export interface TableOfContentsProps {
  headings: DocumentHeading[];
}

export function TableOfContents({ headings }: TableOfContentsProps) {
  if (headings.length < 3) {
    return null;
  }

  const list = (
    <ul className="flex flex-col text-small">
      {headings.map((heading) => (
        <li
          key={heading.id}
          // Third-level headings are indented to show they sit under the previous
          // second-level one.
          className={heading.depth === 3 ? "ps-4" : undefined}
        >
          <a
            href={`#${heading.id}`}
            className="block py-1 leading-snug text-ink-muted no-underline hover:text-ink hover:underline"
          >
            {heading.text}
          </a>
        </li>
      ))}
    </ul>
  );

  // Beside the article where there is room. On a phone it would otherwise land after
  // the last paragraph, so there it is folded up above the first one instead.
  return (
    <nav aria-label="On this page" className="lg:sticky lg:top-8">
      <details className="border-3 border-ink bg-note lg:hidden">
        <summary className="cursor-pointer px-4 py-2.5 text-small font-extrabold text-ink">
          On this page
        </summary>
        <div className="px-4 pb-4">{list}</div>
      </details>

      <div className="hidden lg:block">
        <h2 className="mb-2 text-small font-extrabold text-ink">On this page</h2>
        {list}
      </div>
    </nav>
  );
}
