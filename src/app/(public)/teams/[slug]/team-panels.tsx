import Link from "next/link";
import { FloatingBackToTop } from "@/components/ui/back-to-top";
import { JumpChips } from "@/components/ui/jump-chips";
import { JUMP_TARGET, jumpId } from "@/components/ui/jump-chips.logic";
import { ChevronRight } from "lucide-react";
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
import { PlayerAvatar } from "@/components/public/player-avatar";
import { seasonLabel } from "@/lib/labels";
import { gameweekSpan, groupMatchesBySeason, previewSectionKey, seasonSections } from "./history.logic";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SearchNoMatches } from "@/components/ui/no-matches";

type Team = NonNullable<Awaited<ReturnType<typeof getTeamBySlug>>>;

export function SquadPanel({ squad, shownSquad, squadQuery, position }: {
  squad: SquadPlayer[];
  shownSquad: SquadPlayer[];
  squadQuery: string;
  /** The position filter, if one is on. */
  position?: string;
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

          {shownSquad.length === 0 && squadQuery ? (
            <SearchNoMatches query={squadQuery} noun="players" param="sq" filtered={Boolean(position)} />
          ) : shownSquad.length === 0 ? (
            <EmptyState>No player in that position.</EmptyState>
          ) : (
            <>
            {/* Phones get a card list; the table is for tablets and up. */}
            <ul className="flex flex-col gap-2 sm:hidden">
              {shownSquad.map((player) => (
                <li key={player.id}>
                  <Link
                    href={`/players/${player.id}`}
                    className="flex min-h-14 items-center gap-3 rounded-xl bg-bg-elev p-3 shadow-e1"
                  >
                    <PlayerAvatar
                      name={player.name}
                      photoUrl={player.photoUrl}
                      jerseyNo={player.jerseyNo}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-fg">
                        {player.name}
                      </span>
                      <span className="block text-small text-fg-muted">{player.position}</span>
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
                          className="flex w-fit items-center gap-3 font-medium text-fg hover:underline"
                        >
                          {/* The number has its own column here. */}
                          <PlayerAvatar name={player.name} photoUrl={player.photoUrl} size={32} />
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

export function HistoryPanel({ teamId, history, seasonSquads, searchedMatches, allMatches, q }: {
  teamId: string;
  history: Awaited<ReturnType<typeof getClubHistory>>;
  seasonSquads: Awaited<ReturnType<typeof getClubSeasonSquads>>;
  searchedMatches: Awaited<ReturnType<typeof getTeamMatchesAllTime>>;
  allMatches: Awaited<ReturnType<typeof getTeamMatchesAllTime>>;
  q: string;
}) {
  // A search narrows to the seasons that have a match for it.
  const sections = seasonSections(groupMatchesBySeason(searchedMatches, teamId), seasonSquads).filter(
    (section) => !q || section.matches.length > 0,
  );

  const previewKey = previewSectionKey(sections);

  return (
    <>
      {/* Season by season first: the shape of a career, before the detail. */}
      {history.seasons.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-subtitle font-display text-fg">Season by season</h2>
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
                        <Link href={`/seasons/${row.seasonSlug}`} className="hover:underline">
                          {seasonLabel(row.seasonNumber)}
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
                          <span className="text-fg-muted">{row.competitionName}</span>
                          {row.honour === "champion" ? (
                            <Badge variant="gold">Champion</Badge>
                          ) : row.honour === "runner_up" ? (
                            <Badge variant="outline">Runner-up</Badge>
                          ) : null}
                        </span>
                      </TableCell>
                      {/* A knockout has no table, so no position to quote. */}
                      <TableCell className="text-center text-rank text-fg">{row.rank ?? "—"}</TableCell>
                      <TableCell className="text-center tabular-nums">{row.record.played}</TableCell>
                      <TableCell className="text-center tabular-nums">{row.record.won}</TableCell>
                      <TableCell className="text-center tabular-nums">{row.record.drawn}</TableCell>
                      <TableCell className="text-center tabular-nums">{row.record.lost}</TableCell>
                      <TableCell className="text-center tabular-nums">{row.record.goalsFor}</TableCell>
                      <TableCell className="text-center tabular-nums">{row.record.goalsAgainst}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-subtitle font-display text-fg">Every season, in detail</h2>
          <span className="text-small text-fg-subtle">
            {q
              ? `${searchedMatches.length} of ${allMatches.length} matches`
              : `${allMatches.length} matches in all`}
            , newest season first
          </span>
        </div>
        {/* Season as well as club: "season 06" is a way through 123 matches. */}
        <FilterBar params={["q"]} search={<SearchInput placeholder="Search by club or season" />} />

        {/* Straight to a season: scrolls to it and opens its matches. */}
        <JumpChips
          label="Jump to season"
          openDetails
          targets={sections.map((section) => ({
            id: jumpId("season", section.key),
            label: section.seasonNumber === null ? section.seasonName : seasonLabel(section.seasonNumber),
          }))}
        />

        {sections.length === 0 && q && allMatches.length > 0 ? (
          <SearchNoMatches query={q} noun="matches" />
        ) : sections.length === 0 ? (
          <EmptyState>No matches on record.</EmptyState>
        ) : (
          <div className="flex flex-col gap-3">
            {sections.map((section) => (
              <div
                key={section.key}
                id={jumpId("season", section.key)}
                className={`flex flex-col gap-1 rounded-xl bg-bg-elev p-4 shadow-e1 ${JUMP_TARGET}`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <h3 className="text-body font-medium text-fg">
                    {section.seasonNumber === null ? section.seasonName : seasonLabel(section.seasonNumber)}
                  </h3>
                  {section.record.played > 0 ? (
                    <span className="text-small text-fg-muted tabular-nums">
                      <span className="sr-only">Won, drawn, lost: </span>
                      W{section.record.won} · D{section.record.drawn} · L{section.record.lost}
                    </span>
                  ) : null}
                </div>

                {section.matches.length > 0 ? (
                  <>
                    {/* The newest season opens on its latest matches; the rest is one tap away. */}
                    {section.key === previewKey && !q ? (
                      <div className="pt-2">
                        <MatchList matches={section.matches.slice(0, LATEST_PREVIEW)} empty="" grouped={false} contextClub={teamId} />
                      </div>
                    ) : null}
                    {section.key === previewKey && !q && section.matches.length <= LATEST_PREVIEW ? null : (
                      <details data-jump-open="" className="group" open={Boolean(q) || undefined}>
                        <summary className={SUMMARY}>
                          <Chevron />
                          <span className="group-open:hidden">
                            Show all matches ({section.matches.length})
                          </span>
                          <span className="hidden group-open:inline">
                            Hide matches ({section.matches.length})
                          </span>
                        </summary>
                        <div className="pt-3">
                          <MatchList matches={section.matches} empty="" contextClub={teamId} />
                        </div>
                      </details>
                    )}
                  </>
                ) : null}

                {/*
                  Read from the memberships, not from who is at the club now.
                */}
                {section.squad ? (
                  <details className="group">
                    <summary className={SUMMARY}>
                      <Chevron />
                      Squad ({section.squad.players.length} player
                      {section.squad.players.length === 1 ? "" : "s"})
                    </summary>
                    <ul className="flex flex-wrap gap-x-4 gap-y-1 pt-2">
                      {section.squad.players.map((player) => (
                        <li key={`${player.playerId}-${player.fromGameweek ?? ""}`}>
                          <Link
                            href={`/players/${player.playerId}`}
                            className="inline-flex min-h-8 items-center text-body text-fg-body hover:text-fg hover:underline pointer-coarse:min-h-11"
                          >
                            {player.jerseyNo ? (
                              <span className="mr-1.5 text-small tabular-nums text-fg-subtle">
                                {player.jerseyNo}
                              </span>
                            ) : null}
                            {player.name}
                            {/* Only where they did not stay the whole season. */}
                            {gameweekSpan(player.fromGameweek, player.toGameweek) ? (
                              <span className="ml-1 text-small text-fg-subtle">
                                {gameweekSpan(player.fromGameweek, player.toGameweek)}
                              </span>
                            ) : null}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>
      <FloatingBackToTop />
    </>
  );
}

/** Matches the newest season shows before "Show all". */
const LATEST_PREVIEW = 6;

const SUMMARY =
  "flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg text-body text-accent-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden";

function Chevron() {
  return (
    <ChevronRight
      aria-hidden="true"
      className="size-4 shrink-0 text-fg-subtle transition-transform group-open:rotate-90 motion-reduce:transition-none"
    />
  );
}

export function OpponentsPanel({ team, searchedOpponents, total, q }: {
  team: Team;
  searchedOpponents: ReturnType<typeof byOpponent>;
  /** Every opponent before the search, so "nothing yet" is never called a failed search. */
  total: number;
  q: string;
}) {
  return (
    <>
      <p className="text-small text-fg-subtle">
        Every club {team.name} has played. A tie settled on penalties counts as a
        draw, as it does everywhere else on the site.
      </p>

      <FilterBar params={["q", "sort", "dir"]} search={<SearchInput placeholder="Search opponents" />} />

      {searchedOpponents.length === 0 && q && total > 0 ? (
        <SearchNoMatches query={q} noun="clubs" />
      ) : searchedOpponents.length === 0 ? (
        <EmptyState>No opponents on record.</EmptyState>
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
