import Link from "next/link";
import type { ReactNode } from "react";
import { ClubBadge } from "@/components/public/team-crest";
import { Surface } from "./surface";
import { leaderValueClass, statValueClass, type StatTone } from "./stat.logic";

export type StatTileProps = {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  tone?: StatTone;
};

/** One headline number with its label (and an optional line of context). */
export function StatTile({ label, value, hint, tone = "default" }: StatTileProps) {
  return (
    // Depth from the surface step and shadow only — Surface's rule: never a border as well.
    <Surface padded={false} className="flex min-w-0 flex-col gap-0.5 p-3">
      <span className="truncate text-small text-fg-subtle">{label}</span>
      <span className={statValueClass(tone)}>{value}</span>
      {hint ? <span className="truncate text-small text-fg-muted">{hint}</span> : null}
    </Surface>
  );
}

/**
 * A row of stat tiles: two columns on a narrow container, four from @md. A
 * container query, so it fits a sidebar card as well as a full-width page.
 */
export function StatRow({ items, className }: { items: StatTileProps[]; className?: string }) {
  return (
    <div className={`@container ${className ?? ""}`}>
      <div className="grid grid-cols-2 gap-3 @md:grid-cols-4">
        {items.map((item, i) => (
          <StatTile key={i} {...item} />
        ))}
      </div>
    </div>
  );
}

/**
 * One line of a leaderboard: rank, club badge, name over club, value. The whole
 * row is the link (44px+ target). Put it in an <li>.
 */
export function LeaderRow({
  rank,
  name,
  club,
  value,
  valueLabel,
  href,
}: {
  rank: number;
  name: string;
  club?: { name: string; logoUrl?: string | null };
  value: ReactNode;
  valueLabel: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="flex min-h-11 items-center gap-3 rounded-md px-2 py-1.5 transition-colors hover:bg-bg-hover motion-reduce:transition-none"
    >
      <span className="w-6 shrink-0 text-center text-rank tabular-nums text-fg-subtle">{rank}</span>
      {club ? <ClubBadge name={club.name} logoUrl={club.logoUrl} size={28} /> : null}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-body text-fg">{name}</span>
        {club ? <span className="truncate text-small text-fg-subtle">{club.name}</span> : null}
      </span>
      <span className="flex shrink-0 items-baseline gap-1">
        <span className={leaderValueClass(rank)}>{value}</span>
        <span className="text-small text-fg-subtle">{valueLabel}</span>
      </span>
    </Link>
  );
}
