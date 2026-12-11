import Link from "next/link";
import { FloatingBackToTop } from "@/components/ui/back-to-top";
import { JumpToMyClub } from "@/components/public/my-club";
import { MY_CLUB_SLOT } from "@/lib/my-club";
import { PageContainer } from "@/components/ui/page-container";
import { Trophy, Medal, Swords, Flame, CalendarRange } from "lucide-react";
import {
  getAllTimePlayers,
  getRecords,
  MIN_PLAYED,
  MIN_SIDE,
  type ClubTotals,
} from "@/server/public/records";
import type { AllTimePlayer } from "@/server/public/all-time-agg";
import type { PublicMatch } from "@/server/public/matches";
import { PageHeader } from "@/components/ui/page-header";
import { StatTile } from "@/components/ui/stat";
import { ClubBadge } from "@/components/public/team-crest";
import { EmptyState } from "@/components/public/empty-state";
import { ResponsiveTable, type Column } from "@/components/ui/responsive-table";
import { Surface } from "@/components/ui/surface";
import { FilterBar, SearchInput, SortHeader } from "@/components/ui/filters";
import { matchesText } from "@/lib/filter";
import { parseListParams } from "@/lib/list-params";
import { COMPETITION_META } from "@/lib/competitions";
import { SearchNoMatches } from "@/components/ui/no-matches";

export const metadata = {
  title: "Records",
  description:
    "Every VFA season counted at once: the roll of honour, the most dominant clubs, the biggest wins, the all-time top players, and an all-time table of every club that has played.",
};

/*
  Two rules this page holds to, both of which a console-style archive breaks:

  1. Nothing behind a dropdown. Every number is on screen when the page opens;
     the filters narrow what is already there.
  2. Every record links to its evidence. "Biggest win: 12–0" is a link to that
     match, not a claim you have to take on trust.
*/

const nf = new Intl.NumberFormat("en-GB");

function pct(value: number) {
  return `${value.toFixed(1)}%`;
}

/** A club with its crest; a departed club has no page to link to. */
function Club({
  club,
  size = 28,
  linked = true,
}: {
  club: Pick<ClubTotals, "name" | "slug" | "logo">;
  size?: 20 | 28 | 40;
  /** False inside a row that is itself the link. */
  linked?: boolean;
}) {
  const inner = (
    <>
      <ClubBadge name={club.name} logoUrl={club.logo} size={size} />
      <span className="truncate">{club.name}</span>
    </>
  );
  return club.slug && linked ? (
    <Link
      href={`/teams/${club.slug}`}
      className="flex min-h-11 min-w-0 items-center gap-2 font-medium text-fg hover:underline focus-visible:outline-2 focus-visible:outline-ring"
    >
      {inner}
    </Link>
  ) : (
    <span className="flex min-w-0 items-center gap-2 font-medium text-fg">{inner}</span>
  );
}

/**
 * One record as a short table rather than a single name.
 *
 * A console-style archive names a winner and stops. Second and third are the
 * whole argument — "most dominant: Athletico Madrid" says far less than seeing
 * how far clear of the next club they are.
 */
function Leaders({
  title,
  note,
  rows,
  empty,
}: {
  title: string;
  note?: string;
  rows: { club: ClubTotals; value: string; hint: string }[];
  empty: string;
}) {
  return (
    <section className="flex flex-col gap-3 rounded-xl bg-bg-elev p-4 shadow-e1">
      <div className="flex flex-col gap-0.5">
        <h3 className="text-subtitle font-display text-fg">{title}</h3>
        {note ? <p className="text-small text-fg-subtle">{note}</p> : null}
      </div>
      {rows.length === 0 ? (
        <p className="text-small text-fg-muted">{empty}</p>
      ) : (
        <ol className="flex flex-col">
          {rows.map((row, index) => (
            <li
              key={row.club.teamId}
              className="flex items-center gap-3 border-b border-border py-2 last:border-0 last:pb-0"
            >
              <span className="w-5 shrink-0 text-rank tabular-nums text-fg-subtle">
                {index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <Club club={row.club} />
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-stat font-display leading-none text-fg">
                  {row.value}
                </span>
                <span className="block text-small text-fg-subtle">{row.hint}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

/**
 * The player version of Leaders. Each row is a link to the player's page, where
 * the career behind the number is shown season by season.
 */
function PlayerLeaders({
  title,
  rows,
  value,
  hint,
  empty,
}: {
  title: string;
  rows: AllTimePlayer[];
  value: (row: AllTimePlayer) => number;
  hint: (row: AllTimePlayer) => string;
  empty: string;
}) {
  return (
    <section className="flex flex-col gap-3 rounded-xl bg-bg-elev p-4 shadow-e1">
      <h3 className="text-subtitle font-display text-fg">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-small text-fg-muted">{empty}</p>
      ) : (
        <ol className="flex flex-col">
          {rows.map((row) => (
            <li key={row.playerId} className="border-b border-border last:border-0">
              <Link
                href={`/players/${row.playerId}`}
                className="-mx-2 flex min-h-11 items-center gap-3 rounded-md px-2 py-2 hover:bg-bg-hover focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="w-5 shrink-0 text-rank tabular-nums text-fg-subtle">
                  {row.rank}
                </span>
                {row.teamId ? (
                  <ClubBadge name={row.teamName} logoUrl={row.teamLogo} size={28} />
                ) : (
                  <span className="size-7 shrink-0" aria-hidden />
                )}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium text-fg">{row.playerName}</span>
                  {row.teamId ? (
                    <span className="truncate text-small text-fg-subtle">{row.teamName}</span>
                  ) : null}
                </span>
                <span className="shrink-0 text-right">
                  <span className="tnum block text-stat font-display leading-none text-fg">
                    {value(row)}
                  </span>
                  <span className="block text-small text-fg-subtle">{hint(row)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** A single extreme, linked to the match or season it happened in. */
function Extreme({
  icon: Icon,
  label,
  headline,
  detail,
  href,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  headline: React.ReactNode;
  detail: React.ReactNode;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="flex flex-col gap-2 rounded-xl bg-bg-elev p-4 shadow-e1 transition-colors hover:bg-bg-hover"
    >
      <span className="flex items-center gap-2 text-small text-fg-subtle">
        <Icon className="size-4" />
        {label}
      </span>
      <span className="text-subtitle font-display text-fg">{headline}</span>
      <span className="text-small text-fg-muted">{detail}</span>
    </Link>
  );
}

function scoreline(match: PublicMatch) {
  return `${match.homeName ?? "?"} ${match.homeScore}–${match.awayScore} ${match.awayName ?? "?"}`;
}

function where(match: PublicMatch) {
  const meta = match.competitionCode ? COMPETITION_META[match.competitionCode] : null;
  return [match.seasonName, meta?.short ?? match.competitionName]
    .filter(Boolean)
    .join(" · ");
}

/** Which column the all-time table may be ordered by; the first is the default. */
const SORTABLE = [
  "played",
  "name",
  "won",
  "drawn",
  "lost",
  "goalsFor",
  "goalsAgainst",
  "goalDiff",
  "winRate",
  "trophies",
] as const;

function signed(value: number) {
  return value > 0 ? `+${value}` : String(value);
}

type RankedClub = ClubTotals & { rank: number };

function stat(
  key: (typeof SORTABLE)[number],
  header: string,
  priority: 1 | 2 | 3,
  cell: (club: RankedClub) => React.ReactNode,
): Column<RankedClub> {
  return {
    key,
    header: (
      <SortHeader field={key} align="center">
        {header}
      </SortHeader>
    ),
    priority,
    align: "center",
    cell,
  };
}

const allTimeColumns: Column<RankedClub>[] = [
  {
    key: "rank",
    header: "#",
    priority: 1,
    sticky: true,
    width: "2.5rem",
    align: "center",
    cell: (club) => <span className="text-rank text-fg-subtle">{club.rank}</span>,
  },
  {
    key: "name",
    header: <SortHeader field="name">Club</SortHeader>,
    priority: 1,
    sticky: true,
    cell: (club) => <Club club={club} linked={false} />,
  },
  stat("played", "P", 1, (club) => club.played),
  stat("won", "W", 1, (club) => club.won),
  stat("drawn", "D", 2, (club) => club.drawn),
  stat("lost", "L", 2, (club) => club.lost),
  stat("goalsFor", "GF", 3, (club) => club.goalsFor),
  stat("goalsAgainst", "GA", 3, (club) => club.goalsAgainst),
  stat("goalDiff", "GD", 2, (club) => signed(club.goalDiff)),
  stat("winRate", "Win %", 1, (club) => `${club.winRate.toFixed(0)}%`),
  stat("trophies", "Titles", 2, (club) =>
    club.trophies > 0 ? (
      <span className="inline-flex items-center gap-1">
        <Trophy className="size-3.5 text-comp-vpl" aria-hidden />
        {club.trophies}
      </span>
    ) : club.runnerUps > 0 ? (
      <span className="inline-flex items-center gap-1 text-fg-subtle">
        <Medal className="size-3.5" aria-hidden />
        {club.runnerUps}
      </span>
    ) : (
      <span className="text-fg-subtle">—</span>
    ),
  ),
];

export async function RecordsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; sort?: string; dir?: string }>;
}) {
  const params = await searchParams;
  const { q, sort, ascending } = parseListParams(params, {
    sortable: SORTABLE,
    defaultDir: "desc",
  });

  const [records, players] = await Promise.all([getRecords(), getAllTimePlayers()]);
  const { coverage, clubs, seasons, gaps, biggestWin, highestScoring } = records;

  if (coverage.matches === 0) {
    return (
      <PageContainer kind="data">
        <div className="flex flex-col gap-8">
          <PageHeader title="Records" description="Every VFA season, counted at once." />
          <EmptyState>No matches on record yet.</EmptyState>
        </div>
      </PageContainer>
    );
  }

  const top = (
    pick: (club: ClubTotals) => number,
    eligible: (club: ClubTotals) => boolean,
    format: (club: ClubTotals) => { value: string; hint: string },
    count = 5,
  ) =>
    clubs
      .filter(eligible)
      .sort((a, b) => pick(b) - pick(a) || b.played - a.played)
      .slice(0, count)
      .map((club) => ({ club, ...format(club) }));

  const trophies = top(
    (club) => club.trophies,
    (club) => club.trophies > 0,
    (club) => ({
      value: String(club.trophies),
      hint:
        club.runnerUps > 0
          ? `${club.runnerUps} final${club.runnerUps === 1 ? "" : "s"} lost`
          : "never lost a final",
    }),
  );

  const runnerUps = top(
    (club) => club.runnerUps,
    (club) => club.runnerUps > 0,
    (club) => ({
      value: String(club.runnerUps),
      hint: club.trophies > 0 ? `${club.trophies} won` : "never won one",
    }),
  );

  const dominant = top(
    (club) => club.winRate,
    (club) => club.played >= MIN_PLAYED,
    (club) => ({ value: pct(club.winRate), hint: `${club.won} of ${club.played}` }),
  );

  const atHome = top(
    (club) => club.homeRate,
    (club) => club.homePlayed >= MIN_SIDE,
    (club) => ({
      value: pct(club.homeRate),
      hint: `${club.homeWon} of ${club.homePlayed}`,
    }),
  );

  const away = top(
    (club) => club.awayRate,
    (club) => club.awayPlayed >= MIN_SIDE,
    (club) => ({
      value: pct(club.awayRate),
      hint: `${club.awayWon} of ${club.awayPlayed}`,
    }),
  );

  const busiest = [...seasons].sort((a, b) => b.goals - a.goals)[0] ?? null;

  // The player lists start later than the club ones when older seasons kept no scorers.
  const since = players.since;
  const playersStartLater = since !== null && seasons.some((season) => season.number < since.number);

  /*
    Filtering and sorting happen here rather than in the query: the whole set
    is already in memory for the records above, so a second round trip to
    narrow twenty-odd rows would buy nothing.
  */
  const table = clubs
    .filter((club) => matchesText([club.name], q))
    .sort((a, b) => {
      const by =
        sort === "name"
          ? a.name.localeCompare(b.name)
          : (a[sort as keyof ClubTotals] as number) -
              (b[sort as keyof ClubTotals] as number) || a.played - b.played;
      return ascending ? by : -by;
    });
  const ranked = table.map((club, index) => ({ ...club, rank: index + 1 }));

  return (
    <PageContainer kind="data">
      <div className="flex flex-col gap-10">
        <PageHeader
          title="Records"
          description={
            <>
              {gaps.length > 0
                ? `${coverage.seasons} of ${coverage.seasons + gaps.length} seasons`
                : `${coverage.seasons} seasons`}
              , {nf.format(coverage.matches)} matches and{" "}
              {nf.format(coverage.goals)} goals, counted from the match record itself —
              every competition, league and cup alike.
            </>
          }
        />

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          <StatTile label="Seasons counted" value={coverage.seasons} />
          <StatTile label="Matches" value={nf.format(coverage.matches)} />
          <StatTile label="Goals" value={nf.format(coverage.goals)} />
          <StatTile label="Clubs" value={coverage.clubs} />
          <StatTile
            label="Goals per match"
            value={coverage.goalsPerMatch.toFixed(2)}
            className="col-span-2 sm:col-span-1"
          />
        </div>

        {/*
          Said out loud rather than left to be noticed: the seasons page lists
          more seasons than this page counts, because one of them has a champion
          and no surviving results.
        */}
        {gaps.length > 0 ? (
          <p className="-mt-6 text-small text-fg-subtle">
            {gaps.map((gap, index) => (
              <span key={gap.slug}>
                {index > 0 ? ", " : ""}
                <Link href={`/seasons/${gap.slug}`} className="items-center hover:text-fg pointer-coarse:inline-flex pointer-coarse:min-h-11">
                  {gap.name}
                </Link>
              </span>
            ))}{" "}
            {gaps.length === 1 ? "is" : "are"} not counted here — the champions are on the
            honours board but the results did not survive.
          </p>
        ) : null}

        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-title font-display text-fg">The roll of honour</h2>
            <Link
              href="/honours"
              className="inline-flex min-h-9 items-center text-small text-fg-subtle hover:text-fg pointer-coarse:min-h-11"
            >
              Season by season →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Leaders
              title="Most trophies"
              note="Champions of any VFA competition."
              rows={trophies}
              empty="No titles awarded yet."
            />
            <Leaders
              title="Most runners-up"
              note="The other side of a final."
              rows={runnerUps}
              empty="No finals lost yet."
            />
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-title font-display text-fg">Dominance</h2>
            <span className="text-small text-fg-subtle">
              {MIN_PLAYED} matches minimum, {MIN_SIDE} at home or away
            </span>
          </div>
          {/* The floor keeps a club that played four and won three off every list. */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <Leaders
              title="Best win rate"
              note="All competitions."
              rows={dominant}
              empty={`No club has played ${MIN_PLAYED} matches yet.`}
            />
            <Leaders
              title="Best at home"
              rows={atHome}
              empty={`No club has ${MIN_SIDE} home matches yet.`}
            />
            <Leaders
              title="Best away"
              rows={away}
              empty={`No club has ${MIN_SIDE} away matches yet.`}
            />
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="text-title font-display text-fg">Extremes</h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {biggestWin ? (
              <Extreme
                icon={Swords}
                label="Biggest win"
                headline={scoreline(biggestWin)}
                detail={where(biggestWin)}
                href={`/matches/${biggestWin.id}`}
              />
            ) : null}
            {highestScoring ? (
              <Extreme
                icon={Flame}
                label="Highest-scoring match"
                headline={scoreline(highestScoring)}
                detail={`${(highestScoring.homeScore ?? 0) + (highestScoring.awayScore ?? 0)} goals · ${where(highestScoring)}`}
                href={`/matches/${highestScoring.id}`}
              />
            ) : null}
            {busiest ? (
              <Extreme
                icon={CalendarRange}
                label="Most goals in a season"
                headline={`${nf.format(busiest.goals)} goals`}
                detail={`${busiest.name} · ${busiest.matches} matches, ${busiest.goalsPerMatch.toFixed(2)} per match`}
                href={`/seasons/${busiest.slug}`}
              />
            ) : null}
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-title font-display text-fg">All-time players</h2>
            <Link
              href="/stats"
              className="inline-flex min-h-9 items-center text-small text-fg-subtle hover:text-fg pointer-coarse:min-h-11"
            >
              This season →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <PlayerLeaders
              title="Most goals"
              rows={players.goals}
              value={(row) => row.goals}
              hint={(row) => plural(row.assists, "assist")}
              empty="No goals on record yet."
            />
            <PlayerLeaders
              title="Most assists"
              rows={players.assists}
              value={(row) => row.assists}
              hint={(row) => plural(row.goals, "goal")}
              empty="No assists on record yet."
            />
            <PlayerLeaders
              title="Most man of the match awards"
              rows={players.motm}
              value={(row) => row.motm}
              hint={(row) => `${row.goals} G · ${row.assists} A`}
              empty="No man of the match awards yet."
            />
          </div>
          {/*
            Said out loud for the same reason as the gaps above: the club numbers
            go back further than the player numbers, and the lists should not
            read as if the early seasons had no scorers.
          */}
          {since && playersStartLater ? (
            <p className="text-small text-fg-subtle">
              Counted from{" "}
              <Link
                href={`/seasons/${since.slug}`}
                className="items-center hover:text-fg pointer-coarse:inline-flex pointer-coarse:min-h-11"
              >
                {since.name}
              </Link>
              , the first season with goalscorers, assists and men of the match on record —
              the seasons before it kept the scores only. Every competition, cups included.
            </p>
          ) : (
            <p className="text-small text-fg-subtle">Every competition, cups included.</p>
          )}
        </section>

        <section id="all-time" className="flex flex-col gap-4">
          {/* As tall as "Jump to my club" from the start, so it arriving moves nothing. */}
          <div className={`flex items-center gap-2 ${MY_CLUB_SLOT}`}>
            <h2 className="min-w-0 flex-1 text-title font-display text-fg">Every club, all-time</h2>
            <span className="shrink-0 text-small text-fg-subtle">
              {table.length === clubs.length
                ? `${clubs.length} clubs`
                : `${table.length} of ${clubs.length} clubs`}
            </span>
            <JumpToMyClub scopeId="all-time" clubs={ranked.map((club) => club.teamId)} />
          </div>

          <FilterBar params={["q", "sort", "dir"]} search={<SearchInput placeholder="Search clubs" />} />

          {table.length === 0 && q && clubs.length > 0 ? (
            <SearchNoMatches query={q} noun="clubs" />
          ) : table.length === 0 ? (
            <EmptyState>No clubs on record yet.</EmptyState>
          ) : (
            <ResponsiveTable
              caption="Every club, all-time"
              columns={allTimeColumns}
              rows={ranked}
              rowKey={(club) => club.teamId}
              rowHref={(club) => (club.slug ? `/teams/${club.slug}` : "")}
              rowLabel={(club) => club.name}
              rowClub={(club) => club.teamId}
              sort={{ key: sort, dir: ascending ? "asc" : "desc" }}
              renderCard={(club) => (
                <Surface pad="sm" className="flex min-h-11 items-center gap-3">
                  <span className="tnum w-6 shrink-0 text-center text-rank text-fg-subtle">
                    {club.rank}
                  </span>
                  <ClubBadge name={club.name} logoUrl={club.logo} size={40} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium text-fg">{club.name}</span>
                    <span className="tnum text-small text-fg-subtle">
                      {club.played} played · {club.won}W {club.drawn}D {club.lost}L · GD{" "}
                      {signed(club.goalDiff)}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="tnum block text-stat font-display leading-none text-fg">
                      {club.winRate.toFixed(0)}%
                    </span>
                    <span className="block text-small text-fg-subtle">
                      {club.trophies > 0
                        ? `${club.trophies} title${club.trophies === 1 ? "" : "s"}`
                        : "win rate"}
                    </span>
                  </span>
                </Surface>
              )}
            />
          )}
          <p className="text-small text-fg-subtle">
            Counted from every match played, cup ties included — so a club&rsquo;s figures
            here are larger than the league table it finished in. A medal in the Titles
            column is a runner-up finish with no title yet.
          </p>
        </section>
      </div>
      <FloatingBackToTop />
    </PageContainer>
  );
}
