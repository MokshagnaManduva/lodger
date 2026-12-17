import { PetStage } from "@/components/pet/PetStage";
import { Button } from "@/components/ui/Button";
import type { PlayablePack } from "@/lib/pet/playable";

/**
 * The first thing on the page: a headline with someone living under it.
 *
 * The shelf runs the full width of the window, so the character has the run of the place,
 * and the words end above its head so it never stands on a button.
 */

export interface HeroSectionProps {
  title: string;
  description: string;
  primaryAction: { href: string; label: string };
  secondaryAction: { href: string; label: string };
  packs: PlayablePack[];
}

export function HeroSection({
  title,
  description,
  primaryAction,
  secondaryAction,
  packs,
}: HeroSectionProps) {
  return (
    <section className="checker overflow-x-clip">
      <div className="mx-auto max-w-page px-gutter pt-12 sm:pt-16">
        <h1 className="max-w-[12ch] text-display uppercase text-ink">{title}</h1>
        <div className="mt-7 flex flex-col items-start gap-x-12 gap-y-6 lg:flex-row lg:items-center">
          <p className="max-w-[48ch] text-lead text-ink">{description}</p>
          <div className="flex flex-wrap gap-4">
            <Button href={primaryAction.href} external>
              {primaryAction.label}
            </Button>
            <Button href={secondaryAction.href} variant="secondary">
              {secondaryAction.label}
            </Button>
          </div>
        </div>
      </div>

      {packs.length > 0 ? (
        <PetStage
          packs={packs}
          across={0.72}
          className="h-60 [--px:2] sm:h-76 sm:[--px:3] xl:-mt-24 xl:h-96"
        />
      ) : null}
    </section>
  );
}
