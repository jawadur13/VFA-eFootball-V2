import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { TeamCrest } from "@/components/public/team-crest";
import { FormGuide } from "@/components/public/form-guide";
import { PlayerAvatar } from "@/components/public/player-avatar";
import { Surface } from "@/components/ui/surface";
import { outcome } from "@/lib/competitions";
import {
  biggestWinOf,
  lastPlayed,
  ordinal,
  positionSeries,
  positionsLabel,
  sparklinePoints,
  type PositionPoint,
  type TopScorer,
} from "@/lib/club-overview";
import type { PublicMatch } from "@/server/public/matches";
import type { ClubSeason } from "@/server/public/teams";

const LINK_ROW =
  "flex min-h-11 items-center gap-3 rounded-lg px-2 -mx-2 transition-colors hover:bg-bg-hover focus-visible:outline-2 focus-visible:outline-ring";

function Heading({ children }: { children: React.ReactNode }) {
  return <h3 className="text-subtitle font-display text-fg">{children}</h3>;
}

/** The club's side of a match: who it played, and the score from its own end. */
function sided(match: PublicMatch, teamId: string) {
  const home = match.homeTeamId === teamId;
  return {
    opponent: home ? match.awayName : match.homeName,
    opponentLogo: home ? match.awayLogo : match.homeLogo,
    gf: (home ? match.homeScore : match.awayScore) ?? 0,
    ga: (home ? match.awayScore : match.homeScore) ?? 0,
    home,
  };
}

/**
 * The finishing-position line: first place at the top, one dot per season.
 *
 * Inline SVG, so it costs no request and prints. The `aria-label` lists every
 * finish in words, because a line has no other accessible form; the `<title>`
 * on each dot is the hover and long-press name.
 */
function PositionSparkline({ series }: { series: PositionPoint[] }) {
  const width = 280;
  const height = 64;
  const points = sparklinePoints(series, width, height, 8);
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ");
  const label = positionsLabel(series);
  const latest = series[series.length - 1];
  const best = Math.min(...series.map((p) => p.rank));

  // One season is a fact, not a trend: a lone dot on an empty chart says less than a sentence.
  if (series.length === 1) {
    return (
      <p className="text-fg-body">
        {ordinal(latest.rank)} in the league, {latest.seasonName}.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <svg
        role="img"
        aria-label={label}
        viewBox={`0 0 ${width} ${height}`}
        className="h-16 w-full max-w-sm text-accent-blue"
        preserveAspectRatio="none"
      >
        <title>{label}</title>
        {points.length > 1 ? (
          <path
            d={path}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        ) : null}
        {points.map((p) => (
          <circle key={p.seasonNumber} cx={p.x} cy={p.y} r={3.5} fill="currentColor">
            <title>{`${p.seasonName}: ${ordinal(p.rank)}`}</title>
          </circle>
        ))}
      </svg>
      <p className="text-small text-fg-muted">
        Latest {ordinal(latest.rank)} ({latest.seasonName}) · best {ordinal(best)}
      </p>
    </div>
  );
}

/**
 * What a club page opens on, beyond the trophies: how it is playing, its best
 * day, who scores for it, and where it has finished.
 *
 * Everything but the top scorer is shaped from matches and history the page
 * already holds, so none of it adds a read. A club with no history renders
 * nothing here — the caller shows its own empty state.
 */
export function OverviewPanel({
  teamId,
  teamSlug,
  matches,
  seasons,
  topScorer,
  opponentCount,
}: {
  teamId: string;
  teamSlug: string;
  matches: PublicMatch[];
  seasons: ClubSeason[];
  topScorer: TopScorer | null;
  opponentCount: number;
}) {
  const recent = lastPlayed(matches, 5);
  const form = recent.map((match) => {
    const s = sided(match, teamId);
    return outcome(s.gf, s.ga);
  });
  const win = biggestWinOf(matches, teamId);
  const series = positionSeries(seasons);

  if (recent.length === 0 && !win && !topScorer && series.length === 0 && opponentCount === 0) {
    return null;
  }

  return (
    <div className="grid grid-cols-1 gap-6 @container lg:grid-cols-2">
      {recent.length > 0 ? (
        <section className="flex flex-col gap-3 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Heading>Last {recent.length}</Heading>
            <FormGuide results={form} />
          </div>
          <ul className="flex flex-col">
            {[...recent].reverse().map((match) => {
              const s = sided(match, teamId);
              const result = outcome(s.gf, s.ga);
              return (
                <li key={match.id}>
                  <Link
                    href={`/matches/${match.id}`}
                    aria-label={`${s.home ? "Home" : "Away"} ${s.home ? "against" : "at"} ${s.opponent ?? "TBD"}, ${s.gf} ${s.ga}, ${result === "W" ? "won" : result === "L" ? "lost" : "drew"}`}
                    className={LINK_ROW}
                  >
                    <TeamCrest name={s.opponent ?? "TBD"} logoUrl={s.opponentLogo} size={28} />
                    <span className="min-w-0 flex-1 truncate text-fg-body">
                      <span className="text-fg-subtle">{s.home ? "vs" : "at"}</span>{" "}
                      {s.opponent ?? "TBD"}
                    </span>
                    <span className="hidden shrink-0 text-small text-fg-subtle sm:inline">
                      {match.seasonName}
                    </span>
                    <span className="tnum shrink-0 font-semibold text-fg">
                      {s.gf}–{s.ga}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`flex size-6 shrink-0 items-center justify-center rounded-md text-small font-bold ${
                        result === "W"
                          ? "bg-success text-bg"
                          : result === "L"
                            ? "bg-danger text-bg"
                            : "bg-warning text-bg"
                      }`}
                    >
                      {result}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {win ? (
        <section className="flex flex-col gap-3">
          <Heading>Biggest win</Heading>
          {(() => {
            const s = sided(win, teamId);
            return (
              <Link href={`/matches/${win.id}`} className="block">
                <Surface className="flex items-center gap-3 transition-colors hover:bg-bg-hover">
                  <TeamCrest name={s.opponent ?? "TBD"} logoUrl={s.opponentLogo} size={40} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="tnum text-stat font-display leading-none text-fg">
                      {s.gf}–{s.ga}
                    </span>
                    <span className="truncate text-small text-fg-muted">
                      {s.home ? "vs" : "at"} {s.opponent ?? "TBD"}
                      {win.seasonName ? ` · ${win.seasonName}` : ""}
                    </span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-fg-subtle" aria-hidden="true" />
                </Surface>
              </Link>
            );
          })()}
        </section>
      ) : null}

      {topScorer ? (
        <section className="flex flex-col gap-3">
          <Heading>Top scorer</Heading>
          <Link href={`/players/${topScorer.playerId}`} className="block">
            <Surface className="flex items-center gap-3 transition-colors hover:bg-bg-hover">
              <PlayerAvatar name={topScorer.name} photoUrl={topScorer.photoUrl} size={40} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium text-fg">{topScorer.name}</span>
                <span className="text-small text-fg-muted">
                  {topScorer.goals} goals for the club, all seasons
                </span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-fg-subtle" aria-hidden="true" />
            </Surface>
          </Link>
        </section>
      ) : null}

      {series.length > 0 ? (
        <section className="flex flex-col gap-3">
          <Heading>League finishes</Heading>
          <PositionSparkline series={series} />
        </section>
      ) : null}

      {opponentCount > 0 ? (
        <section className="flex flex-col gap-3">
          <Heading>Against every club</Heading>
          <Link
            href={`/teams/${teamSlug}?tab=opponents`}
            className="flex min-h-11 items-center justify-between gap-3 rounded-xl bg-bg-elev p-4 text-fg-body shadow-e1 transition-colors hover:bg-bg-hover focus-visible:outline-2 focus-visible:outline-ring"
          >
            <span>
              Record against all {opponentCount} club{opponentCount === 1 ? "" : "s"} it has met
            </span>
            <ChevronRight className="size-4 shrink-0 text-fg-subtle" aria-hidden="true" />
          </Link>
        </section>
      ) : null}
    </div>
  );
}
