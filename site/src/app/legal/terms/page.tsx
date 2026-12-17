import type { Metadata } from "next";
import Link from "next/link";

import { PolicyLayout } from "@/components/legal/PolicyLayout";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { legalConfig, legalField } from "@/lib/legal-config";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Terms of use",
  description:
    "The terms covering this website and the Lodger application. The software is free, " +
    "provided as-is, with no warranty.",
};

export default function TermsPage() {
  return (
    <PolicyLayout
      title="Terms of use"
      summary="What you can expect from this project, and what it expects from you. There is no charge and no warranty."
    >
      <h2>What these terms cover</h2>
      <p>
        These terms apply to this website and to the {siteConfig.name} application. By
        using either, you agree to them. If you do not, please do not use them.
      </p>

      <h2>The software is free</h2>
      <p>
        {siteConfig.name} costs nothing. There is no purchase, no subscription, no trial
        that converts into a charge, no paid tier and no in-app purchase. Nothing on this
        site takes payment or asks for payment details, and no feature is withheld behind
        one.
      </p>
      <p>
        If you ever encounter something claiming to be a paid version of{" "}
        {siteConfig.name}, it does not come from this project.
      </p>

      <h2>Licence</h2>
      <p>
        The source code is published in the{" "}
        <ExternalLink href={siteConfig.repoUrl}>project repository</ExternalLink>. Your
        rights to use, modify and redistribute it are set by the licence in that
        repository, which takes precedence over anything on this page.
      </p>
      <p>
        Characters are licensed separately from the application. Each character states
        its own licence in its manifest, shown on its page in the{" "}
        <Link href="/packs">character gallery</Link>. Those terms may be more restrictive
        than the application&rsquo;s — in particular, a character may not permit
        commercial use. Check a character&rsquo;s own licence before reusing its artwork.
      </p>
      <p>
        Please note that the repository does not yet contain a complete set of licence
        files. Until it does, treat all artwork as reserved by its author and ask before
        reusing it. This is recorded as an open gap in the project&rsquo;s own notes.
      </p>

      <h2>No warranty</h2>
      <p>
        {siteConfig.name} is provided &ldquo;as is&rdquo;, without warranty of any kind,
        express or implied, including but not limited to the implied warranties of
        merchantability, fitness for a particular purpose and non-infringement.
      </p>
      <p>
        It is a small program that draws a character on your screen. It is not intended
        for any safety-critical, medical, financial or otherwise consequential purpose,
        and you should not use it for one.
      </p>

      <h2>Limitation of liability</h2>
      <p>
        To the fullest extent permitted by law, the project and its contributors are not
        liable for any claim, damages or other liability arising from the use of the
        software or this website, whether in contract, tort or otherwise.
      </p>
      <p>
        Nothing in these terms limits liability for death or personal injury caused by
        negligence, for fraud, or for anything else that cannot lawfully be excluded.
        Some jurisdictions do not allow certain exclusions, so parts of this section may
        not apply to you; your statutory consumer rights are unaffected.
      </p>

      <h2>Acceptable use</h2>
      <p>When using this website, please do not:</p>
      <ul>
        <li>attempt to gain unauthorised access to it or to any related system;</li>
        <li>use it to distribute malware or unlawful material;</li>
        <li>
          misrepresent your work as being endorsed by or affiliated with this project.
        </li>
      </ul>
      <p>
        You are welcome to link to this site, quote it with attribution, and build your
        own characters for the application.
      </p>

      <h2>Third-party characters</h2>
      <p>
        Characters you install from elsewhere are made by other people. This project does
        not review, endorse or take responsibility for them. They cannot contain
        executable code, which limits what a bad one can do — but their artwork and their
        licensing are the responsibility of whoever made them.
      </p>

      <h2>Changes</h2>
      <p>
        These terms may be updated. The date at the top of this page shows when they last
        changed substantively. Continuing to use the site or the software after a change
        means you accept the updated terms.
      </p>

      <h2>Governing law and contact</h2>
      <p>
        These terms are governed by the laws of {legalField(legalConfig.jurisdiction)}.
        Questions about them can go to {legalField(legalConfig.contactEmail)}.
      </p>
    </PolicyLayout>
  );
}
