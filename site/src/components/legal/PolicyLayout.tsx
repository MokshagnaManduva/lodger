import type { ReactNode } from "react";

import { Container } from "@/components/layout/Container";
import { legalConfig, legalIdentityIsComplete } from "@/lib/legal-config";

/**
 * The shared frame for every policy page.
 *
 * All policy pages carry the same three things: a title, the date the policies last
 * changed substantively, and a standing note that these documents describe how the site
 * actually works and have not been reviewed by a lawyer.
 *
 * While the operator identity is unfilled, a visible warning appears. That warning is a
 * backstop: `scripts/verify-build.mjs` already fails the build in that state, so it
 * should never be seen in a deployed site. It exists so that if the check is ever
 * removed, the gap is obvious on the page rather than silent.
 */

export interface PolicyLayoutProps {
  title: string;
  /** One sentence under the title summarising what this page covers. */
  summary: string;
  children: ReactNode;
}

export function PolicyLayout({ title, summary, children }: PolicyLayoutProps) {
  const identityComplete = legalIdentityIsComplete();

  return (
    <Container width="reading" className="py-12">
      <header className="flex flex-col gap-3 border-b-3 border-ink pb-6">
        <h1 className="text-title uppercase text-ink">{title}</h1>
        <p className="text-ink-muted">{summary}</p>
        <p className="text-small text-ink-muted">
          Last updated{" "}
          <time dateTime={legalConfig.policiesLastUpdated}>
            {legalConfig.policiesLastUpdated}
          </time>
        </p>
      </header>

      {!identityComplete ? (
        <p
          role="alert"
          className="mt-6 border-3 border-dashed border-ink bg-gold-light p-4 text-small text-ink"
        >
          <strong>Not ready to publish.</strong> The operator name, address, contact
          address and governing jurisdiction have not been filled in. Set them in
          <code className="mx-1 font-mono">src/lib/legal-config.ts</code> before this site
          goes live.
        </p>
      ) : null}

      <div className="prose mt-8">{children}</div>

      <p className="mt-10 border-t-3 border-ink pt-6 text-small text-ink-muted">
        These policies describe how this website and the Lodger application actually
        behave. They were written by the project, not by a lawyer, and are not legal
        advice. If you are relying on them for a legal purpose, have them reviewed.
      </p>
    </Container>
  );
}
