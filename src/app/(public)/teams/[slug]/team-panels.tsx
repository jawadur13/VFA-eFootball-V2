import Link from "next/link";
import { getTeamBySlug, getClubHistory, type SquadPlayer, getClubSeasonSquads } from "@/server/public/teams";
import { getTeamMatchesAllTime } from "@/server/public/matches";
import { COMPETITION_META } from "@/lib/competitions";
import { captainBadge, captainTitle } from "@/lib/squad-warnings";
import { byOpponent } from "@/lib/head-to-head";
import { FilterBar, FilterSelect, SearchInput, SortHeader } from "@/components/ui/filters";
import { POSITIONS } from "@/lib/squad-order";

import { TeamCrest } from "@/components/public/team-crest";
import { MatchList } from "@/components/public/match-list";
import { EmptyState } from "@/components/public/empty-state";
import { Badge } from "@/components/ui/badge";
import { ProfilePhoto } from "@/components/public/profile-photo";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type Team = NonNullable<Awaited<ReturnType<typeof getTeamBySlug>>>;

export function SquadPanel({ squad, shownSquad, squadQuery }: {
  squad: SquadPlayer[];
  shownSquad: SquadPlayer[];
  squadQuery: string;
}) {
  return (
    <>
      {squad.length === 0 ? (
        <EmptyState>No players on the roster yet.</EmptyState>
      ) : (
        <div className="flex flex-col gap-4">
          <FilterBar
            params={["sq", "pos", "psort", "pdir"]}
            search={<SearchInput placeholder="Search the squad" param="sq" />}
            aside={
              <span className="text-small text-fg-subtle">
                {shownSquad.length} of {squad.length}
              </span>
            }
          >
            <FilterSelect
              param="pos"
              label="Position"
              allLabel="All positions"
              options={POSITIONS.map((value) => ({ value, label: value }))}
            />
          </FilterBar>

          {shownSquad.length === 0 ? (
            <EmptyState>
              {squadQuery
                ? `No player matches "${squadQuery}".`
                : "No player in that position."}
            </EmptyState>
          ) : (
            <>
            {/* Phones get a card list; the table is for tablets and up. */}
            <ul className="flex flex-col gap-2 sm:hidden">
              {shownSquad.map((player) => (
                <li key={player.id}>
                  <Link
                    href={`/players/${player.id}`}
                    className="flex items-center gap-3 rounded-xl bg-bg-elev p-3 shadow-e1"
                  >
                    <ProfilePhoto
                      src={player.photoUrl}
                      size={44}
                      fallback={player.jerseyNo ?? player.name.charAt(0)}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-fg">
                        {player.name}
                      </span>
                      <span className="block text-small text-fg-muted">
                        {player.jerseyNo != null ? `#${player.jerseyNo} · ` : ""}
                        {player.position}
                      </span>
                    </span>
                    {captainBadge(player.captainRank) ? (
                      <Badge
                        variant="outline"
                        title={captainTitle(player.captainRank) ?? undefined}
                      >
                        {captainBadge(player.captainRank)}
                      </Badge>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto rounded-xl bg-bg-elev shadow-e1 sm:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-16">
                      <SortHeader field="number" sortParam="psort" dirParam="pdir">
                        #
                      </SortHeader>
                    </TableHead>
                    <TableHead>
                      <SortHeader field="name" sortParam="psort" dirParam="pdir">
                        Player
                      </SortHeader>
                    </TableHead>
                    <TableHead className="w-24">
                      <SortHeader field="armband" sortParam="psort" dirParam="pdir">
                        Armband
                      </SortHeader>
                    </TableHead>
                    <TableHead className="w-20">
                      <SortHeader field="position" sortParam="psort" dirParam="pdir">
                        Pos
                      </SortHeader>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shownSquad.map((player) => (
                    <TableRow key={player.id}>
                      <TableCell className="tnum text-fg-muted">
                        {player.jerseyNo ?? "—"}
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/players/${player.id}`}
                          className="font-medium text-fg hover:underline"
                        >
                          {player.name}
                        </Link>
                      </TableCell>
                      <TableCell>
                        {captainBadge(player.captainRank) ? (
                          <Badge
                            variant="outline"
                            title={captainTitle(player.captainRank) ?? undefined}
                          >
                            {captainBadge(player.captainRank)}
                          </Badge>
                        ) : (
                          <span className="text-fg-subtle">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{player.position}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            </>
          )}
        </div>
      )}
    </>
  );
}

export function HistoryPanel({ history, seasonSquads, searchedMatches, allMatches, q }: {
  history: Awaited<ReturnType<typeof getClubHistory>>;
  seasonSquads: Awaited<ReturnType<typeof getClubSeasonSquads>>;
  searchedMatches: Awaited<ReturnType<typeof getTeamMatchesAllTime>>;
  allMatches: Awaited<ReturnType<typeof getTeamMatchesAllTime>>;
  q: string;
}) {
  return (
    <>
      {/* Season by season first: the shape of a career, before the detail. */}
      {history.seasons.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h3 className="text-subtitle font-display text-fg">Season by season</h3>
          <div className="overflow-x-auto rounded-xl bg-bg-elev shadow-e1">
            <Table className="min-w-[640px]">
              <TableHeader>
                <TableRow>
                  <TableHead className="sticky left-0 z-10 bg-bg-elev">Season</TableHead>
                  <TableHead>Competition</TableHead>
                  <TableHead className="w-16 text-center">Pos</TableHead>
                  <TableHead className="w-12 text-center">P</TableHead>
                  <TableHead className="w-12 text-center">W</TableHead>
                  <TableHead className="w-12 text-center">D</TableHead>
                  <TableHead className="w-12 text-center">L</TableHead>
                  <TableHead className="w-14 text-center">GF</TableHead>
                  <TableHead className="w-14 text-center">GA</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.seasons.map((row) => {
                  const meta = COMPETITION_META[row.competitionCode];
                  return (
                    <TableRow key={`${row.seasonId}-${row.competitionSlug}`}>
                      <TableCell className="sticky left-0 z-10 bg-bg-elev font-medium text-fg">
                        <Link
                          href={`/seasons/${row.seasonSlug}`}
                          className="hover:underline"
                        >
                          {row.seasonName}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <span className="flex flex-wrap items-center gap-2">
                          <span
                            style={{ color: meta.accentVar }}
                            className="text-small font-display font-bold"
                          >
                            {row.competitionCode}
                          </span>
                          <span className="text-fg-muted">
                            {row.competitionName}
                          </span>
                          {row.honour === "champion" ? (
                            <Badge variant="gold">Champion</Badge>
                          ) : row.honour === "runner_up" ? (
                            <Badge variant="outline">Runner-up</Badge>
                          ) : null}
                        </span>
                      </TableCell>
                      {/* A knockout has no table, so no position to quote. */}
                      <TableCell className="text-center text-rank text-fg">
                        {row.rank ?? "—"}
                      </TableCell>
                      <TableCell className="text-center tabular-nums">
                        {row.record.played}
                      </TableCell>
                      <TableCell className="text-center tabular-nums">
                        {row.record.won}
                      </TableCell>
                      <TableCell className="text-center tabular-nums">
                        {row.record.drawn}
                      </TableCell>
                      <TableCell className="text-center tabular-nums">
                        {row.record.lost}
                      </TableCell>
                      <TableCell className="text-center tabular-nums">
                        {row.record.goalsFor}
                      </TableCell>
                      <TableCell className="text-center tabular-nums">
                        {row.record.goalsAgainst}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </section>
      ) : null}

      {/*
        Read from the memberships, not from who is at the club now —
        which is the difference between a squad and a squad list.
      */}
      {seasonSquads.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h3 className="text-subtitle font-display text-fg">Squads by season</h3>
          <div className="flex flex-col gap-3">
            {seasonSquads.map((season) => (
              <div
                key={season.seasonId}
                className="flex flex-col gap-2 rounded-xl bg-bg-elev p-4 shadow-e1"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-body font-medium text-fg">
                    {season.seasonName}
                  </span>
                  <span className="text-small text-fg-subtle">
                    {season.players.length} player
                    {season.players.length === 1 ? "" : "s"}
                  </span>
                </div>
                <ul className="flex flex-wrap gap-x-4 gap-y-1">
                  {season.players.map((player) => (
                    <li key={`${player.playerId}-${player.fromGameweek ?? ""}`}>
                      <Link
                        href={`/players/${player.playerId}`}
                        className="text-body text-fg-body hover:text-fg hover:underline"
                      >
                        {player.jerseyNo ? (
                          <span className="mr-1.5 text-small tabular-nums text-fg-subtle">
                            {player.jerseyNo}
                          </span>
                        ) : null}
                        {player.name}
                        {/* Only where they did not stay the whole season. */}
                        {player.fromGameweek || player.toGameweek ? (
                          <span className="ml-1 text-small text-fg-subtle">
                            GW {player.fromGameweek ?? 1}–{player.toGameweek ?? ""}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-subtitle font-display text-fg">Every match</h3>
          <span className="text-small text-fg-subtle">
            {q
              ? `${searchedMatches.length} of ${allMatches.length}`
              : `${allMatches.length} in all`}
            , newest first
          </span>
        </div>
        {/* Season as well as club: "season 06" is a way through 123 matches. */}
        <FilterBar params={["q"]} search={<SearchInput placeholder="Search by club or season" />} />
        <MatchList
          matches={searchedMatches}
          empty={q ? "No match matches that search." : "No matches on record."}
        />
      </section>
    </>
  );
}

export function OpponentsPanel({ team, searchedOpponents }: {
  team: Team;
  searchedOpponents: ReturnType<typeof byOpponent>;
}) {
  return (
    <>
      <p className="text-small text-fg-subtle">
        Every club {team.name} has played. A tie settled on penalties counts as a
        draw, as it does everywhere else on the site.
      </p>

      <FilterBar params={["q", "sort", "dir"]} search={<SearchInput placeholder="Search opponents" />} />

      {searchedOpponents.length === 0 ? (
        <EmptyState>No opponent matches that search.</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-xl bg-bg-elev shadow-e1">
          <Table className="min-w-[560px]">
            <TableHeader>
              <TableRow>
                <TableHead className="sticky left-0 z-10 bg-bg-elev">
                  <SortHeader field="name">Opponent</SortHeader>
                </TableHead>
                <TableHead className="w-12 text-center">
                  <SortHeader field="played" align="center">
                    P
                  </SortHeader>
                </TableHead>
                <TableHead className="w-12 text-center">
                  <SortHeader field="won" align="center">
                    W
                  </SortHeader>
                </TableHead>
                <TableHead className="w-12 text-center">
                  <SortHeader field="drawn" align="center">
                    D
                  </SortHeader>
                </TableHead>
                <TableHead className="w-12 text-center">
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
              </TableRow>
            </TableHeader>
            <TableBody>
              {searchedOpponents.map((row) => (
                <TableRow key={row.teamId}>
                  <TableCell className="sticky left-0 z-10 bg-bg-elev">
                    <span className="flex min-w-0 items-center gap-2 font-medium text-fg">
                      <TeamCrest name={row.name} logoUrl={row.logo} size={24} />
                      {row.slug ? (
                        <Link
                          href={`/teams/${row.slug}`}
                          className="hover:underline"
                        >
                          {row.name}
                        </Link>
                      ) : (
                        row.name
                      )}
                    </span>
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    {row.played}
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    {row.won}
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    {row.drawn}
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    {row.lost}
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    {row.goalsFor}
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    {row.goalsAgainst}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
