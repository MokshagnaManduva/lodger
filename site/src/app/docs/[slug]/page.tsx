import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { TableOfContents } from "@/components/docs/TableOfContents";
import { Container } from "@/components/layout/Container";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { findDocument, listDocuments, renderDocument } from "@/lib/docs";
import { githubBlobUrl } from "@/lib/site-config";

/**
 * One documentation page, rendered from the repository's Markdown.
 *
 * `dynamicParams = false` means only the slugs listed by generateStaticParams exist;
 * anything else is a 404 rather than an attempted render. In a static export that is
 * the honest behaviour — there is no server to generate a page on demand.
 */

interface DocsPageProps {
  // In Next 16 route params arrive as a Promise and must be awaited. This is a
  // breaking change from earlier versions, where they were a plain object.
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return listDocuments().map((document) => ({ slug: document.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: DocsPageProps): Promise<Metadata> {
  const { slug } = await params;
  const document = findDocument(slug);

  if (!document) return {};

  return {
    title: document.title,
    description: document.summary,
  };
}

export default async function DocumentPage({ params }: DocsPageProps) {
  const { slug } = await params;

  if (!findDocument(slug)) {
    notFound();
  }

  const { document, html, headings } = await renderDocument(slug);

  return (
    <Container className="py-12">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_15rem]">
        <aside className="lg:order-3">
          <TableOfContents headings={headings} />
        </aside>

        <article className="min-w-0 lg:order-2">
          <header className="mb-8 flex flex-col gap-3 border-b-3 border-ink pb-6">
            <h1 className="text-title uppercase text-ink">
              {document.title}
            </h1>
            <p className="text-ink-muted">{document.summary}</p>
            <p className="text-micro text-ink-muted">
              Published from{" "}
              <ExternalLink href={githubBlobUrl(`Docs/${document.sourceFile}`)}>
                Docs/{document.sourceFile}
              </ExternalLink>{" "}
              in the repository.
            </p>
          </header>

          {/*
            The HTML comes from the project's own Markdown files, compiled at build
            time by a pipeline we control — not from user input or a remote source.
            Headings are given ids by rehype-slug so the contents list can link to them.
          */}
          <div className="prose" dangerouslySetInnerHTML={{ __html: html }} />
        </article>
      </div>
    </Container>
  );
}
