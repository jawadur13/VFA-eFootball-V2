import Link from "next/link";
import { ClubBadge } from "@/components/public/team-crest";
import { StatRow } from "@/components/ui/stat";
import { seasonLabel } from "@/lib/labels";
import { ordinal } from "@/lib/club-overview";
import type { SeasonCard } from "@/lib/club-season-card";

/**
 * The club an article is about, and how its latest season is going, under the
 * text. Server-rendered from data the club page already reads, so it is in the
 * static HTML and costs the article nothing at runtime.
 */
export function ArticleClubCard({
  club,
  card,
}: {
  club: { name: string; slug: string; logoUrl: string | null };
  card: SeasonCard;
}) {
  const href = `/teams/${club.slug}`;
  return (
    <aside aria-labelledby="club-card-title" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <ClubBadge name={club.name} logoUrl={club.logoUrl} size={40} />
          <div className="flex min-w-0 flex-col">
            <h2 id="club-card-title" className="text-subtitle font-display break-words text-fg">
              {club.name}
            </h2>
            <span className="text-small text-fg-subtle">{seasonLabel(card.seasonNumber)}</span>
          </div>
        </div>
        <Link
          href={href}
          className="inline-flex min-h-9 shrink-0 items-center text-small text-accent-blue hover:underline pointer-coarse:min-h-11"
        >
          Club page →
        </Link>
      </div>
      <StatRow
        items={[
          { label: "Position", value: card.rank === null ? "—" : ordinal(card.rank) },
          { label: "Played", value: card.played },
          { label: "Won · drawn · lost", value: `${card.won} · ${card.drawn} · ${card.lost}` },
          {
            label: "Goals for · against",
            value: `${card.goalsFor} · ${card.goalsAgainst}`,
            hint: `${card.goalDiff > 0 ? "+" : card.goalDiff < 0 ? "−" : ""}${Math.abs(card.goalDiff)} goal difference`,
          },
        ]}
      />
    </aside>
  );
}
