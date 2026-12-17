import { CastSection } from "@/components/pet/CastSection";
import { DaySection } from "@/components/pet/DaySection";
import { FlipbookSection } from "@/components/pet/FlipbookSection";
import { HeroSection } from "@/components/sections/HeroSection";
import { MoveInSection } from "@/components/sections/MoveInSection";
import { listPacks } from "@/lib/packs";
import { toPlayable } from "@/lib/pet/playable";
import { siteConfig } from "@/lib/site-config";

/**
 * The landing page: its words, and the order of its sections.
 *
 * The page is the demo. The characters on it run on the same files the app does, so
 * nothing here has to be taken on trust. With no packs in the repository the sections that
 * need one are left out and the page still stands up.
 */

const getIt = { href: siteConfig.repoUrl, label: "Get Lodger" };

export default function HomePage() {
  const packs = listPacks().flatMap((pack) => toPlayable(pack) ?? []);
  const star = packs[0];
  // Whoever waves: arms moving is the easiest thing to follow drawing by drawing.
  const waver = packs.find((pack) => pack.clips.greet) ?? star;

  return (
    <>
      <HeroSection
        title="Someone lives here now"
        description={
          "Lodger puts a small character on your Mac. They stroll along the bottom of " +
          "your screen, nod off when it gets quiet, and are always pleased to see you."
        }
        primaryAction={getIt}
        secondaryAction={{ href: "#characters", label: "Meet them" }}
        packs={packs}
      />

      {star ? (
        <DaySection
          heading={`A day with ${star.name}`}
          pack={star}
          moments={[
            {
              time: "9:00",
              sky: "dawn",
              clips: ["walk", "tiptoe"],
              title: "Already up",
              text: "You open your laptop and there they are, out for a stroll along the bottom of the screen.",
            },
            {
              time: "11:30",
              sky: "day",
              clips: ["watch", "inspect"],
              title: "They notice you",
              text: "Bring the cursor close and they turn to look. Rush past and you might make them jump.",
            },
            {
              time: "14:00",
              sky: "afternoon",
              clips: ["toss_emblem", "greet", "inspect"],
              title: "Busy with their own things",
              text: "A little trick, a tip of the hat, a sit-down. Nobody asked. It is just nice to have company.",
            },
            {
              time: "17:30",
              sky: "dusk",
              clips: ["grabbed", "held"],
              title: "In the way? Move them",
              text: "Pick them up and put them down somewhere else. They never take your keyboard or interrupt your typing.",
            },
            {
              time: "23:00",
              sky: "night",
              clips: ["sleep"],
              title: "Out like a light",
              text: "Leave your Mac alone for a while and they doze off. Come back, give them a nudge, and they wake up.",
            },
          ]}
        />
      ) : null}

      {/* The whole of what this site says about performance. The figure is process CPU
          while walking, from Docs/energy-protocol.md; keep it to this one line. */}
      <p className="bg-night px-gutter py-10 text-center text-lead font-bold text-balance text-night-ink sm:text-[1.6rem]">
        Light on your Mac: about <span className="whitespace-nowrap">0.1% of one CPU core</span>{" "}
        while they walk.
      </p>

      {packs.length > 0 ? (
        <CastSection
          heading="Pick your lodger"
          introduction="Everyone has their own habits and their own wardrobe. Try a few things on."
          packs={packs}
        />
      ) : null}

      {waver ? (
        <FlipbookSection
          heading="Or draw your own"
          introduction={
            "A character is a folder: some drawings, and a note of what comes next. No code. " +
            `Flip through ${waver.name}'s wave to see how simple it is.`
          }
          pack={waver}
          clips={["greet", "tip_hat"]}
        />
      ) : null}

      <MoveInSection
        heading="There is room on your desktop"
        description={`Free and open source, for ${siteConfig.minimumMacOS} and later. No account, no tracking, nothing to sign up for.`}
        action={getIt}
        commands={`git clone ${siteConfig.repoUrl}.git\ncd ${siteConfig.repoName}\nmake app\nopen build/Lodger.app`}
      />
    </>
  );
}
