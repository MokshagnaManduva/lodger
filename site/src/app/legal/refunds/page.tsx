import type { Metadata } from "next";
import Link from "next/link";

import { PolicyLayout } from "@/components/legal/PolicyLayout";
import { legalConfig, legalField } from "@/lib/legal-config";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Refund policy",
  description:
    "Lodger is free. No payment is taken, so there is nothing to refund and no fees " +
    "of any kind.",
};

export default function RefundPolicyPage() {
  return (
    <PolicyLayout
      title="Refunds and fees"
      summary="Lodger is free. Nothing is sold, no payment is ever taken, and there are no fees of any kind."
    >
      <h2>Nothing is sold</h2>
      <p>
        {siteConfig.name} is free and open-source software. This project does not sell
        anything, does not take payment, and does not collect payment details. There is
        no purchase to refund because there is no purchase.
      </p>

      <h2>No fees, hidden or otherwise</h2>
      <p>To be explicit about what does not exist:</p>
      <ul>
        <li>no purchase price, licence fee or activation fee;</li>
        <li>no subscription, and no trial that turns into one;</li>
        <li>no in-app purchases and no paid add-ons;</li>
        <li>no paid characters, and no premium features held back from a free tier;</li>
        <li>no advertising, sponsored placements or affiliate links;</li>
        <li>no charge for support, updates or documentation.</li>
      </ul>
      <p>
        Every feature described on this site is included, and the full source code is
        published.
      </p>

      <h2>If that ever changes</h2>
      <p>
        If this project ever does start charging for something, or accepting donations,
        this page will be replaced with real terms before any money changes hands —
        covering what is being charged for, how to cancel, and how to get a refund. A
        pricing page will never appear on this site without a matching refund policy.
      </p>

      <h2>Be cautious of anyone charging you</h2>
      <p>
        Because the software is free and its source is public, anyone can repackage it.
        If you are asked to pay for {siteConfig.name}, that request is not from this
        project, and we cannot refund it. The only official source is the repository
        linked from this site.
      </p>

      <h2>Questions</h2>
      <p>
        If you believe you have been charged for something connected to this project,
        tell us at {legalField(legalConfig.contactEmail)}. See also the{" "}
        <Link href="/legal/terms">terms of use</Link>.
      </p>
    </PolicyLayout>
  );
}
