import type { Metadata } from "next";
import Link from "next/link";

import { PolicyLayout } from "@/components/legal/PolicyLayout";

export const metadata: Metadata = {
  title: "Cookie policy",
  description:
    "This site sets no cookies and stores nothing in your browser, so there is no " +
    "consent banner and nothing to opt out of.",
};

export default function CookiePolicyPage() {
  return (
    <PolicyLayout
      title="Cookies and browser storage"
      summary="This site sets no cookies and stores nothing on your device. That is why there is no consent banner."
    >
      <h2>What this site stores</h2>
      <p>
        Nothing. No cookies are set, by us or by anyone else. Nothing is written to local
        storage, session storage or any other browser storage. No pixels, beacons,
        fingerprinting or similar techniques are used.
      </p>

      <h2>Why there is no cookie banner</h2>
      <p>
        Consent banners exist so that you can refuse storage that is not strictly
        necessary. This site does not store anything, necessary or otherwise, so there
        is nothing to ask you about.
      </p>
      <p>
        Showing a banner anyway would not make the site more private. It would add a
        click to every visit and help train people to dismiss consent dialogs without
        reading them — which is the behaviour consent rules exist to prevent. So we
        store nothing, say so plainly here, and leave you alone.
      </p>

      <h2>How you can check</h2>
      <p>
        You do not have to take our word for it. Open your browser&rsquo;s developer
        tools, look under Storage or Application, and you will find no cookies and no
        stored values for this site. Under the Network tab you will see requests only to
        the domain this page is served from.
      </p>
      <p>
        On our side it is enforced automatically: the site&rsquo;s build fails if any
        cookie or storage API appears anywhere in the published files, or if any page
        references a server other than this one. Those checks run on every deployment, so
        the claim on this page cannot quietly stop being true.
      </p>

      <h2>If this ever changes</h2>
      <p>
        If anything is ever added that stores data on your device, this page will be
        rewritten to describe exactly what is stored and why, and a consent request will
        appear before anything non-essential is set. Refusing will be exactly as easy as
        accepting, nothing will be pre-selected, and the site will work fully either way.
      </p>

      <h2>Related</h2>
      <p>
        See the <Link href="/legal/privacy">privacy policy</Link> for what is and is not
        collected more broadly, and{" "}
        <Link href="/legal/data-request">making a data request</Link> if you want to
        exercise a data protection right.
      </p>
    </PolicyLayout>
  );
}
