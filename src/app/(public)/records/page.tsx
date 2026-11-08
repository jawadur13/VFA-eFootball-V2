import Link from "next/link";
import { PageContainer } from "@/components/ui/page-container";
import { Trophy, Medal, Swords, Flame, CalendarRange } from "lucide-react";
import {
  getRecords,
  MIN_PLAYED,
  MIN_SIDE,
  type ClubTotals,
} from "@/server/public/records";
import type { PublicMatch } from "@/server/public/matches";
import { PageHeader } from "@/components/ui/page-header";
import { StatTile } from "@/components/ui/stat";
import { TeamCrest } from "@/components/public/team-crest";
import { EmptyState } from "@/components/public/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { FilterBar, SearchInput, SortHeader } from "@/components/ui/filters";
import { matchesText } from "@/lib/filter";
import { parseListParams } from "@/lib/list-params";
import { COMPETITION_META } from "@/lib/competitions";

export const metadata = {
  title: "Records",
  description:
    "Every VFA season counted at once: the roll of honour, the most dominant clubs, the biggest wins, and an all-time table of every club that has played.",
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
  size = 24,
}: {
  club: Pick<ClubTotals, "name" | "slug" | "logo">;
  size?: number;
}) {
  const inner = (
    <>
      <TeamCrest name={club.name} logoUrl={club.logo} size={size} />
      <span className="truncate">{club.name}</span>
    </>
  );
  return club.slug ? (
    <Link
      href={`/teams/${club.slug}`}
      className="flex min-w-0 items-center gap-2 font-medium text-fg hover:underline"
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

export default async function RecordsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; sort?: string; dir?: string }>;
}) {
  const params = await searchParams;
  const { q, sort, ascending } = parseListParams(params, {
    sortable: SORTABLE,
    defaultDir: "desc",
  });

  const records = await getRecords();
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

  return (
    <PageContainer kind="data">
      <div className="flex flex-col gap-10">
        <PageHeader
          title="Records"
          description={
            <>
              {coverage.seasons} seasons, {nf.format(coverage.matches)} matches and{" "}
              {nf.format(coverage.goals)} goals, counted from the match record itself —
              every competition, league and cup alike.
            </>
          }
        />

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          <StatTile label="Seasons" value={coverage.seasons} />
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
                <Link href={`/seasons/${gap.slug}`} className="hover:text-fg">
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
            <Link href="/honours" className="text-small text-fg-subtle hover:text-fg">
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
            <h2 className="text-title font-display text-fg">Every club, all-time</h2>
            <span className="text-small text-fg-subtle">
              {table.length === clubs.length
                ? `${clubs.length} clubs`
                : `${table.length} of ${clubs.length} clubs`}
            </span>
          </div>

          <FilterBar params={["q", "sort", "dir"]} search={<SearchInput placeholder="Search clubs" />} />

          {table.length === 0 ? (
            <EmptyState>No club matches that search.</EmptyState>
          ) : (
            <div className="overflow-x-auto rounded-xl bg-bg-elev shadow-e1">
              <Table className="min-w-[720px]">
                <TableHeader>
                  <TableRow>
                    <TableHead className="sticky left-0 z-10 w-10 bg-bg-elev text-center">#</TableHead>
                    <TableHead className="sticky left-10 z-10 bg-bg-elev">
                      <SortHeader field="name">Club</SortHeader>
                    </TableHead>
                    <TableHead className="w-14 text-center">
                      <SortHeader field="played" align="center">
                        P
                      </SortHeader>
                    </TableHead>
                    <TableHead className="w-14 text-center">
                      <SortHeader field="won" align="center">
                        W
                      </SortHeader>
                    </TableHead>
                    <TableHead className="w-14 text-center">
                      <SortHeader field="drawn" align="center">
                        D
                      </SortHeader>
                    </TableHead>
                    <TableHead className="w-14 text-center">
                      <SortHeader field="lost" align="center">
                        L
                      </SortHeader>
                    </TableHead>
                    <TableHead className="w-14 text-center">
                      <SortHeader field="goalsFor" align="center">
                        GF
                      </SortHeader>
                    </TableHead>
                    <TableHead className="w-14 text-center">
                      <SortHeader field="goalsAgainst" align="center">
                        GA
                      </SortHeader>
                    </TableHead>
                    <TableHead className="w-14 text-center">
                      <SortHeader field="goalDiff" align="center">
                        GD
                      </SortHeader>
                    </TableHead>
                    <TableHead className="w-20 text-center">
                      <SortHeader field="winRate" align="center">
                        Win %
                      </SortHeader>
                    </TableHead>
                    <TableHead className="w-20 text-center">
                      <SortHeader field="trophies" align="center">
                        Titles
                      </SortHeader>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {table.map((club, index) => (
                    <TableRow key={club.teamId}>
                      <TableCell className="sticky left-0 z-10 bg-bg-elev text-center text-rank tabular-nums text-fg-subtle">
                        {index + 1}
                      </TableCell>
                      <TableCell className="sticky left-10 z-10 bg-bg-elev">
                        <Club club={club} />
                      </TableCell>
                      <TableCell className="text-center tabular-nums">
                        {club.played}
                      </TableCell>
                      <TableCell className="text-center tabular-nums">{club.won}</TableCell>
                      <TableCell className="text-center tabular-nums">
                        {club.drawn}
                      </TableCell>
                      <TableCell className="text-center tabular-nums">
                        {club.lost}
                      </TableCell>
                      <TableCell className="text-center tabular-nums">
                        {club.goalsFor}
                      </TableCell>
                      <TableCell className="text-center tabular-nums">
                        {club.goalsAgainst}
                      </TableCell>
                      <TableCell className="text-center tabular-nums">
                        {club.goalDiff > 0 ? `+${club.goalDiff}` : club.goalDiff}
                      </TableCell>
                      <TableCell className="text-center tabular-nums">
                        {club.winRate.toFixed(0)}%
                      </TableCell>
                      <TableCell className="text-center">
                        {club.trophies > 0 ? (
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Trophy className="size-3.5 text-comp-vpl" aria-hidden />
                            {club.trophies}
                          </span>
                        ) : club.runnerUps > 0 ? (
                          <span className="inline-flex items-center gap-1 tabular-nums text-fg-subtle">
                            <Medal className="size-3.5" aria-hidden />
                            {club.runnerUps}
                          </span>
                        ) : (
                          <span className="text-fg-subtle">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          <p className="text-small text-fg-subtle">
            Counted from every match played, cup ties included — so a club&rsquo;s figures
            here are larger than the league table it finished in. A medal in the Titles
            column is a runner-up finish with no title yet.
          </p>
        </section>
      </div>
    </PageContainer>
  );
}
