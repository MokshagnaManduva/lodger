import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/Button";
import { CopyCommand } from "@/components/ui/CopyCommand";

/** The end of the page: how to have one of your own. */

export interface MoveInSectionProps {
  heading: string;
  description: string;
  action: { href: string; label: string };
  /** Commands to clone, build and open the app. */
  commands: string;
}

export function MoveInSection({ heading, description, action, commands }: MoveInSectionProps) {
  return (
    // Last on the page: the negative margin closes the gap the footer keeps above it.
    <section
      className="-mb-20 border-t-3 border-ink bg-gold py-16 sm:py-24"
      aria-labelledby="move-in-heading"
    >
      <Container className="grid items-center gap-12 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col items-start gap-5">
          <h2 id="move-in-heading" className="text-title uppercase text-ink">
            {heading}
          </h2>
          <p className="max-w-[44ch] text-lead text-ink">{description}</p>
          <Button href={action.href} variant="secondary" external>
            {action.label}
          </Button>
        </div>

        <div className="flex min-w-0 flex-col gap-3 text-ink">
          <CopyCommand caption="Paste this into Terminal" code={commands} />
          <p className="text-small">
            You need Apple&rsquo;s command line tools. If they are missing, your Mac offers to
            install them.
          </p>
        </div>
      </Container>
    </section>
  );
}
