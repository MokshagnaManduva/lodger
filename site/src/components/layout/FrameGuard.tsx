/**
 * Refuses to be displayed inside someone else's page.
 *
 * WHY THIS IS A SCRIPT AND NOT A HEADER
 *
 * The right way to stop a page being framed is an HTTP response header — either
 * `X-Frame-Options: DENY` or, better, `Content-Security-Policy: frame-ancestors 'none'`.
 * Both are refused by the browser before a single pixel renders, and neither can be
 * defeated from the attacker's page.
 *
 * **GitHub Pages cannot send custom headers.** Verified against live Pages responses:
 * they carry no `x-frame-options` and no `content-security-policy` at all, and there is
 * no configuration to add them. `frame-ancestors` is also explicitly ignored when it
 * appears in a `<meta>` tag, so the meta CSP in the layout cannot cover this either.
 *
 * So this script is the only defence available on that host. It is a real mitigation,
 * not a decorative one — but it has a hole that a header does not, and pretending
 * otherwise would be worse than having nothing:
 *
 *   An attacker who embeds us in `<iframe sandbox="allow-forms">` (no `allow-scripts`)
 *   runs the page with JavaScript disabled. This script never executes, and the frame
 *   renders normally. Sandboxed framing defeats every JavaScript frame-buster ever
 *   written; that is precisely why the header-based directives exist.
 *
 * TO CLOSE THAT HOLE PROPERLY, the site needs a host that sets response headers. See
 * COMPLIANCE.md — the exact configuration is recorded there for Cloudflare, Netlify and
 * Vercel, and it is a small change if the site ever moves.
 *
 * WHAT THIS DOES WHEN IT DOES RUN
 *
 * Tries to navigate the top window to the real page, which is the correct outcome: the
 * visitor ends up on the genuine site rather than inside the attacker's shell. If that
 * navigation is blocked, it replaces the page with a plain warning and a link, so a
 * framed visitor is never shown clickable site UI with an attacker's overlay on top.
 *
 * Written as a plain inline script rather than a React effect deliberately: it must run
 * before anything paints, and a `useEffect` runs after hydration — far too late, since
 * the clickable surface would already be on screen behind the overlay.
 */

/**
 * The guard itself.
 *
 * Two failures were found by actually running this against a hostile page, and both
 * shaped what it does now. They are recorded because both produced a page that looked
 * protected and was not.
 *
 * 1. **Never put HTML markup literals in this string.** No `</script>`, and no
 *    `</head>`. The first version built a warning page from an `innerHTML` string
 *    containing a literal `</head>`, which closed the document head early and truncated
 *    this script mid-token. It threw `Invalid or unexpected token` and never ran.
 *
 * 2. **Do not rearrange the DOM.** The second version cleared `document.body` and
 *    appended a warning. React then hydrated, found a mismatch, re-rendered the whole
 *    tree from scratch, and put the clickable page back. The frame guard "ran" and the
 *    attack still worked.
 *
 * So this version changes exactly one attribute on `<html>` and lets a stylesheet rule
 * do the hiding. A CSS rule in the compiled stylesheet is not something React can
 * reconcile away, and the attribute sits on an element whose children React manages but
 * whose unknown attributes it leaves alone. The matching rules are in globals.css,
 * keyed on `html[data-framed="true"]`.
 */
const frameGuardScript = `
(function () {
  var framed;
  try {
    framed = window.self !== window.top;
  } catch (e) {
    // Reading window.top threw, which itself means we are framed cross-origin.
    framed = true;
  }
  if (!framed) return;

  var root = document.documentElement;

  // The whole defence, in one line. A stylesheet rule keyed on this attribute hides
  // the page and shows a warning, so there is no clickable surface for an overlay to
  // sit on top of. Re-asserted below in case anything clears it.
  var mark = function () {
    if (root && root.getAttribute('data-framed') !== 'true') {
      root.setAttribute('data-framed', 'true');
    }
  };
  mark();

  try {
    // Best outcome: leave the frame entirely. Browsers block this for a cross-origin
    // frame that has had no user gesture, so it often does not fire - which is exactly
    // why the attribute above, not this call, is the actual protection.
    window.top.location.replace(window.location.href);
  } catch (e) {
    // Blocked or sandboxed. The attribute still stands.
  }

  // Hydration replaces large parts of the document. Re-assert on the way through.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mark);
  }
  window.addEventListener('load', mark);
  if (window.MutationObserver) {
    new MutationObserver(mark).observe(root, {
      attributes: true,
      attributeFilter: ['data-framed'],
    });
  }
})();
`;

/**
 * Renders the guard. Placed as early as possible in the document so it executes before
 * the page is painted and therefore before anything is clickable.
 */
export function FrameGuard() {
  return (
    <script
      // The content is this module's own constant, not user or pack data. It is inline
      // because an external script would be fetched too late to prevent the paint.
      dangerouslySetInnerHTML={{ __html: frameGuardScript }}
    />
  );
}
