import Link from "next/link";
import { TeamCrest } from "./team-crest";
import { CompetitionBadge } from "./competition-badge";
import { Badge } from "@/components/ui/badge";
import type { PublicMatch } from "@/server/public/matches";

const STATUS_LABEL: Record<PublicMatch["status"], string> = {
  scheduled: "Scheduled",
  live: "Live",
  played: "FT",
  postponed: "Postponed",
  bye: "BYE",
};

function TeamRow({
  name,
  slug,
  logo,
  score,
  bold,
  showScore,
}: {
  name: string | null;
  slug: string | null;
  logo: string | null;
  score: number | null;
  bold: boolean;
  showScore: boolean;
}) {
  const label = name ?? "TBD";
  const inner = (
    <span className="flex items-center gap-2 truncate">
      <TeamCrest name={label} logoUrl={logo} size={22} />
      <span className={bold ? "truncate font-semibold text-fg" : "truncate text-fg-body"}>
        {label}
      </span>
    </span>
  );

  return (
    <>
      {slug ? (
        <Link href={`/teams/${slug}`} className="hover:underline">
          {inner}
        </Link>
      ) : (
        inner
      )}
      <span className="tnum text-right font-semibold text-fg">
        {showScore ? score : ""}
      </span>
    </>
  );
}

/**
 * Compact match card: competition, round, Gameweek, both clubs and the score.
 *
 * Two things the old card got wrong and this one handles:
 *   * a two-legged tie shows the **aggregate** plus the individual legs — the
 *     aggregate is derived in the database, so it is always right (defect B1)
 *   * a BYE is rendered as a bye, not as "Team vs TBD" (defect B9)
 */
export function MatchCard({ match }: { match: PublicMatch }) {
  const played = match.status === "played";
  const isBye = match.status === "bye";

  const homeWins = played && match.winnerTeamId === match.homeTeamId;
  const awayWins = played && match.winnerTeamId === match.awayTeamId;

  const context = [match.roundLabel, match.groupName].filter(Boolean).join(" · ");

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-bg-elev p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <CompetitionBadge code={match.competitionCode} slug={match.competitionSlug} />
          {context ? (
            <span className="truncate text-xs text-fg-subtle">{context}</span>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {match.gameweekLabel ? (
            <span className="text-xs text-fg-subtle">{match.gameweekLabel}</span>
          ) : null}
          <Badge variant={played ? "default" : "secondary"}>
            {STATUS_LABEL[match.status]}
          </Badge>
        </div>
      </div>

      {isBye ? (
        <div className="flex items-center gap-2">
          <TeamCrest name={match.homeName ?? "TBD"} logoUrl={match.homeLogo} size={22} />
          <span className="text-fg-body">
            {match.homeSlug ? (
              <Link href={`/teams/${match.homeSlug}`} className="hover:underline">
                {match.homeName}
              </Link>
            ) : (
              (match.homeName ?? "TBD")
            )}
          </span>
          <span className="text-sm text-fg-subtle">— rests this round</span>
        </div>
      ) : (
        <div className="grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1">
          <TeamRow
            name={match.homeName}
            slug={match.homeSlug}
            logo={match.homeLogo}
            score={match.homeScore}
            bold={homeWins}
            showScore={played}
          />
          <TeamRow
            name={match.awayName}
            slug={match.awaySlug}
            logo={match.awayLogo}
            score={match.awayScore}
            bold={awayWins}
            showScore={played}
          />
        </div>
      )}

      {played && match.isTwoLegged ? (
        <p className="text-right text-xs text-fg-subtle">
          Aggregate
          {match.legs.length > 0
            ? ` · ${match.legs
                .map((l) => `Leg ${l.leg} ${l.homeScore ?? "–"}–${l.awayScore ?? "–"}`)
                .join(" · ")}`
            : ""}
        </p>
      ) : null}

      {played && match.penalties && match.homePens !== null ? (
        <p className="text-right text-xs text-fg-subtle">
          Penalties {match.homePens}–{match.awayPens}
        </p>
      ) : null}
    </div>
  );
}
