import type { PackSummary } from "@/lib/packs";

/**
 * The countable facts about a character, derived from its manifest.
 *
 * Each figure is computed at build time by scripts/sync-packs.mjs from the pack's own
 * data. None is written down anywhere — which matters, because these numbers change as
 * a character is worked on, and a hardcoded one would quietly go stale.
 */

export interface PackStatsProps {
  pack: PackSummary;
}

interface StatEntry {
  label: string;
  value: string;
}

function buildEntries(pack: PackSummary): StatEntry[] {
  const entries: StatEntry[] = [
    { label: "Animations", value: String(pack.stats.clipCount) },
    { label: "Drawings", value: String(pack.stats.cellCount) },
    { label: "Behaviours", value: String(pack.stats.stateCount) },
  ];

  if (pack.cell) {
    entries.push({ label: "Frame size", value: `${pack.cell.w} × ${pack.cell.h}px` });
  }

  entries.push({
    label: "Sounds",
    value: pack.stats.soundCount === 0 ? "None — silent" : String(pack.stats.soundCount),
  });

  entries.push({
    label: "Extra permissions",
    value:
      pack.stats.capabilityCount === 0
        ? "None needed"
        : String(pack.stats.capabilityCount),
  });

  return entries;
}

export function PackStats({ pack }: PackStatsProps) {
  return (
    <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
      {buildEntries(pack).map((entry) => (
        <div key={entry.label} className="flex flex-col gap-0.5">
          <dt className="text-small text-ink-muted">
            {entry.label}
          </dt>
          <dd className="text-heading text-ink">{entry.value}</dd>
        </div>
      ))}
    </dl>
  );
}
