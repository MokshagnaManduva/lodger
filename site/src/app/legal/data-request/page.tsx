import type { Metadata } from "next";
import Link from "next/link";

import { PolicyLayout } from "@/components/legal/PolicyLayout";
import { legalConfig, legalField } from "@/lib/legal-config";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Your data",
  description:
    "How to request access to or deletion of your personal data, and why there is " +
    "nothing held to delete.",
};

export default function DataRequestPage() {
  return (
    <PolicyLayout
      title="Your data, and how to request it"
      summary="You can ask us to show or delete any personal data we hold about you. The answer will be that we hold none — here is how to ask anyway."
    >
      <h2>What we hold about you</h2>
      <p>
        Nothing. This website collects no personal data, and the {siteConfig.name}
        application sends nothing anywhere. There is no account system, no database, no
        mailing list and no analytics, so there is no record of you to produce or erase.
      </p>

      <h2>Why this page exists anyway</h2>
      <p>
        A right you cannot exercise is not really a right. Telling you &ldquo;we have
        nothing&rdquo; without giving you any way to check, or any address to ask, would
        require you to simply believe us. So here is the route, and a commitment to
        answer.
      </p>

      <h2>How to make a request</h2>
      <p>
        Email {legalField(legalConfig.contactEmail)} and say what you want. It helps to
        include:
      </p>
      <ul>
        <li>what you are asking for — access, correction, deletion, or something else;</li>
        <li>
          any detail that would help identify a record, if you believe one exists — for
          example an email address you think we might have;
        </li>
        <li>a reply address.</li>
      </ul>
      <p>
        You do not need to use a particular form of words, cite a regulation, or explain
        why you are asking.
      </p>

      <h2>What happens next</h2>
      <p>
        We will reply within 30 days. In almost every case the reply will confirm that no
        personal data about you is held, because none is collected. If that ever stops
        being true, the reply will describe exactly what exists and what has been done
        about your request.
      </p>
      <p>There is no charge for making a request.</p>

      <h2>Deleting data held on your own machine</h2>
      <p>
        The application keeps its settings and your installed characters on your own Mac,
        not on any server. Nobody but you has access to them, and removing the app and
        its folder in your Library removes them completely.
      </p>

      <h2>If you are not satisfied</h2>
      <p>
        If you are in the UK or the EEA, you can complain to your national data
        protection authority. You do not have to contact us first, though it is usually
        quicker.
      </p>
      <p>
        See also the <Link href="/legal/privacy">privacy policy</Link> and the{" "}
        <Link href="/legal/cookies">cookie policy</Link>, which explain how the
        &ldquo;nothing is collected&rdquo; claim is enforced automatically on every
        deployment.
      </p>
    </PolicyLayout>
  );
}
