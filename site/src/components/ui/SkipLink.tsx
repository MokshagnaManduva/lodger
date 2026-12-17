/**
 * "Skip to content" — the first thing in the tab order on every page.
 *
 * Someone navigating by keyboard would otherwise tab through the whole header on every
 * page before reaching what they came for. It is hidden until focused, then appears in
 * the top-left corner.
 *
 * The target is `#main-content`, which SiteLayout puts on the <main> element.
 */

export function SkipLink() {
  return (
    <a
      href="#main-content"
      className="sr-only border-3 border-ink bg-gold-light px-4 py-2 font-bold text-ink focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50"
    >
      Skip to content
    </a>
  );
}
