import type { Metadata } from "next";
import Link from "next/link";

import { PolicyLayout } from "@/components/legal/PolicyLayout";
import { legalConfig, legalField } from "@/lib/legal-config";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Privacy policy",
  description:
    "This website collects nothing. No cookies, no analytics, no third-party scripts, " +
    "and no personal data of any kind.",
};

export default function PrivacyPolicyPage() {
  return (
    <PolicyLayout
      title="Privacy policy"
      summary="The short version: this website collects nothing about you, and the app sends nothing anywhere."
    >
      <h2>What this website collects</h2>
      <p>
        Nothing. This site is a set of static files. It sets no cookies, stores nothing
        in your browser, runs no analytics, embeds no third-party scripts, loads no
        fonts or images from other servers, and has no forms, no accounts and no
        newsletter.
      </p>
      <p>
        Because nothing is collected, there is no personal data to share, sell, transfer
        or lose — and nothing for us to hold about you at all.
      </p>
      <p>
        This is checked mechanically rather than just promised: the site&rsquo;s build
        fails if any browser-storage code or any reference to an external server appears
        in the published files. The details are on the{" "}
        <Link href="/legal/cookies">cookies page</Link>.
      </p>

      <h2>What your web host can see</h2>
      <p>
        This site is hosted on GitHub Pages. Like any web server, GitHub receives the
        requests your browser makes in order to send you the pages, which includes your
        IP address and which pages you asked for. That is a function of how the web
        works, it is outside our control, and it is governed by GitHub&rsquo;s own
        privacy statement rather than this one.
      </p>
      <p>
        We do not receive, request or have access to those server logs, and nothing on
        this site adds to what your host would see anyway.
      </p>

      <h2>What the {siteConfig.name} application collects</h2>
      <p>
        Nothing. The app runs entirely on your Mac. It has no account, no sign-in and no
        telemetry, and it does not send usage data, crash reports or anything else to us
        or to anyone else. Its settings and the characters you install stay in your own
        Library folder.
      </p>
      <p>
        Characters are folders of images and settings, not programs. The app will not
        execute code from a character, so installing one cannot cause anything to run,
        phone home or read your files.
      </p>

      <h2>Children</h2>
      <p>
        This website and the {siteConfig.name} application are not directed at children
        under 13, and we do not knowingly collect personal information from children
        under 13 — or, in the United Kingdom and the European Economic Area, from
        children under 16. Since nothing at all is collected from any visitor, no
        information about a child is collected either.
      </p>
      <p>
        If you believe a child has somehow provided personal information in connection
        with this project, contact us at the address below and we will look into it.
      </p>

      <h2>Your rights</h2>
      <p>
        Data protection law gives you rights over personal data held about you —
        including the right to access it, correct it, delete it, restrict its use, and
        object to it being used. Those rights apply to data that exists. Since we hold
        no personal data about you, there is nothing to access, correct or delete.
      </p>
      <p>
        You can still make a request, and we will respond. See{" "}
        <Link href="/legal/data-request">making a data request</Link> for how, and what
        the answer will be.
      </p>

      <h2>Changes to this policy</h2>
      <p>
        If this site ever starts collecting anything — analytics, a mailing list, a
        contact form — this page will be updated before that happens, not after, and the
        date at the top will change. Since the whole claim here is &ldquo;nothing is
        collected&rdquo;, any change to it is a substantive one.
      </p>

      <h2>Who is responsible, and how to get in touch</h2>
      <p>
        This site is operated by {legalField(legalConfig.operatorName)}, who is the data
        controller for the purposes of data protection law. You can reach us at{" "}
        {legalField(legalConfig.contactEmail)}.
      </p>
      <p>
        If you are in the UK or the EEA and you are unhappy with how we have handled a
        privacy question, you also have the right to complain to your national data
        protection authority.
      </p>
    </PolicyLayout>
  );
}
