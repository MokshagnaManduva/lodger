import type { Metadata } from "next";

import { PolicyLayout } from "@/components/legal/PolicyLayout";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { legalConfig, legalField } from "@/lib/legal-config";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Site details",
  description:
    "Who operates this website and how to contact them, including the project " +
    "repository and issue tracker.",
};

/**
 * Operator identity — an imprint, in the sense several jurisdictions require.
 *
 * Every value here comes from src/lib/legal-config.ts, where they are unfilled markers
 * until someone fills them in, and the build fails while any remains unfilled. That is
 * deliberate: a page of invented business details is worse than no page, because it
 * looks authoritative while being false.
 */
export default function ImprintPage() {
  return (
    <PolicyLayout
      title="Site details"
      summary="Who is responsible for this website and this project, and how to reach them."
    >
      <h2>Operator</h2>
      <p>
        This website and the {siteConfig.name} project are operated by{" "}
        {legalField(legalConfig.operatorName)}.
      </p>

      <h2>Address</h2>
      <p>{legalField(legalConfig.operatorAddress)}</p>

      <h2>Contact</h2>
      <p>
        Email: {legalField(legalConfig.contactEmail)}
        <br />
        This is the address for privacy questions, data requests, accessibility problems
        and anything legal.
      </p>
      <p>
        For bugs, feature requests and questions about the software itself, the issue
        tracker is usually faster and is public:{" "}
        <ExternalLink href={`${siteConfig.repoUrl}/issues`}>
          {siteConfig.repoOwner}/{siteConfig.repoName}/issues
        </ExternalLink>
        .
      </p>

      <h2>The project</h2>
      <p>
        {siteConfig.name} is free and open-source software for macOS. The complete source
        code, documentation and build tooling are published at{" "}
        <ExternalLink href={siteConfig.repoUrl}>{siteConfig.repoUrl}</ExternalLink>.
      </p>

      <h2>Hosting</h2>
      <p>
        This website is a set of static files hosted on GitHub Pages, a service of GitHub,
        Inc. As the server delivering these pages, GitHub receives ordinary web request
        information such as your IP address. We have no access to those logs and add
        nothing to them.
      </p>

      <h2>Governing law</h2>
      <p>
        The terms covering this site are governed by the laws of{" "}
        {legalField(legalConfig.jurisdiction)}.
      </p>

      <h2>Responsibility for external links</h2>
      <p>
        This site links to external pages, including the project repository. Those pages
        are maintained by other people and we are not responsible for their contents.
        Nothing on this site loads content from a third party — external destinations are
        reached only when you choose to follow a link.
      </p>
    </PolicyLayout>
  );
}
