import type { Metadata } from "next";

import { PolicyLayout } from "@/components/legal/PolicyLayout";
import { legalConfig, legalField } from "@/lib/legal-config";

export const metadata: Metadata = {
  title: "Accessibility",
  description:
    "What this site does to be usable by everyone, what is checked automatically, " +
    "and the known gaps.",
};

/**
 * The accessibility statement.
 *
 * Deliberately specific about what is *checked* rather than claiming conformance. An
 * automated check catches a minority of real accessibility problems, and a statement
 * that implies otherwise is its own kind of unsupported claim.
 */
export default function AccessibilityPage() {
  return (
    <PolicyLayout
      title="Accessibility"
      summary="What this site does to stay usable by everyone, and where it falls short."
    >
      <h2>What we aim for</h2>
      <p>
        This site targets the Web Content Accessibility Guidelines (WCAG) 2.2 at level
        AA. We have not commissioned an independent audit, so this is a statement of
        intent and current practice rather than a certified conformance claim.
      </p>

      <h2>What is built in</h2>
      <ul>
        <li>
          <strong>Keyboard access.</strong> Everything interactive on this site is a
          link or a button, reachable and operable by keyboard. A &ldquo;skip to content&rdquo; link
          is the first thing in the tab order on every page, so you do not have to tab
          through the header repeatedly. Focus is always visible.
        </li>
        <li>
          <strong>Text alternatives.</strong> Every image has alt text that describes
          what the image conveys. Artwork that has not been supplied yet is marked as a
          labelled placeholder rather than left as an empty box.
        </li>
        <li>
          <strong>Colour contrast.</strong> Text and background pairs are checked against
          the WCAG AA thresholds automatically when the site is built. If a colour change
          drops a pair below the threshold, the build fails.
        </li>
        <li>
          <strong>Structure.</strong> Pages use real headings in order, real lists and
          real landmarks, so screen-reader navigation by heading or region works.
        </li>
        <li>
          <strong>Motion you can stop.</strong> &ldquo;Pause characters&rdquo; at the top
          of every page stops every animation. If your system is set to reduce motion,
          nothing moves until you press play.
        </li>
        <li>
          <strong>Zoom and small screens.</strong> The layout works down to phone width
          and reflows rather than scrolling sideways when text is enlarged.
        </li>
        <li>
          <strong>No interruptions.</strong> There are no pop-ups, no interstitials, no
          cookie banner and no auto-playing audio.
        </li>
      </ul>

      <h2>Known gaps</h2>
      <ul>
        <li>
          <strong>Pausing is not remembered.</strong> This site stores nothing on your
          device, so the choice lasts until you close or reload the page. The reduced
          motion setting on your system applies every time.
        </li>
        <li>
          <strong>Dragging needs a pointer.</strong> A character can be greeted from the
          keyboard, but picked up only with a mouse or a finger. Nothing on the site depends
          on it.
        </li>
        <li>
          <strong>Wide tables.</strong> Some tables on the character-making page scroll
          sideways on a narrow screen.
        </li>
      </ul>

      <h2>Telling us about a problem</h2>
      <p>
        If something here does not work for you, we want to know, and you do not need to
        explain the technical cause. Email{" "}
        {legalField(legalConfig.contactEmail)} describing what you were trying to do and
        what happened. We will reply within 30 days.
      </p>
    </PolicyLayout>
  );
}
