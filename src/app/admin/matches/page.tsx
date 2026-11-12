import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { requireAdmin, can } from "@/server/auth";
import { statusLabel } from "@/lib/labels";
import { authedClient } from "@/server/db";
import { getCurrentSeason } from "@/server/public/seasons";
import { MatchFilters } from "./match-filters";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/ui/page-header";
import { likePattern, parseListParams } from "@/lib/list-params";
import { EmptyState } from "@/components/public/empty-state";
import { ADMIN_MATCH_SORT, compareAdminMatches } from "@/lib/match-order";
import { legLabel } from "@/lib/tie";
import { Pagination, parsePage } from "@/components/public/pagination";
import { MatchSortHeaders } from "./match-sort-headers";
import { listHref, withFrom } from "./match-nav";
import { SearchNoMatches } from "@/components/ui/no-matches";

export const metadata = { title: "Matches" };

/** The actions column stays in view while a wide table scrolls sideways. */
const ACTION_CELL =
  "sticky right-0 bg-bg-elev text-right shadow-[-8px_0_8px_-8px_rgba(0,0,0,.4)]";


const COMPETITION_ORDER: Record<string, number> = {
  VPL: 1,
  VCL: 2,
  VCC: 3,
  VSS: 4,
};

/**
 * Rows on a page.
 *
 * Season 8 is 190 rows — 132 league matches, the cup, and since 0025 every leg
 * and every tie as a row of its own. That was one 970kb page with no way
 * through it but the browser's scrollbar.
 */
const PER_PAGE = 50;

/**
 * Every match in the season, in one filterable list.
 *
 * Until now a match could only be reached by opening its competition and
 * hunting through the Fixtures tab, which is painful when you just want the
 * three matches still missing a result.
 */
export default async function AdminMatchesPage({
  searchParams,
}: {
  searchParams: Promise<{
    competition?: string;
    status?: string;
    gameweek?: string;
    q?: string;
    sort?: string;
    dir?: string;
    page?: string;
  }>;
}) {
  const actor = await requireAdmin();
  const params = await searchParams;
  const { sort, dir, ascending } = parseListParams(params, {
    sortable: ADMIN_MATCH_SORT,
  });
  const page = parsePage(params.page);
  const supabase = await authedClient();
  const season = await getCurrentSeason();

  if (!season) {
    return (
      <EmptyState
        icon={CalendarDays}
        title="No active season"
        action={{ href: "/admin/seasons", label: "Go to Seasons" }}
      >
        Matches belong to a season. Create or start one first, and its fixtures will
        be listed here.
      </EmptyState>
    );
  }

  // `inSeason`: every match this season, unfiltered, so an empty search
  // result can tell "nothing matched" from "there is nothing yet".
  const [{ data: competitions }, { data: gameweeks }, { count: inSeason }] = await Promise.all([
    supabase
      .from("competitions")
      .select("id, code, name")
      .eq("season_id", season.id),
    supabase
      .from("gameweeks")
      .select("id, number, name")
      .eq("season_id", season.id)
      .order("number"),
    supabase
      .from("matches")
      .select("id, competitions!inner(season_id)", { count: "exact", head: true })
      .eq("competitions.season_id", season.id),
  ]);
  const hasAny = (inSeason ?? 0) > 0;

  let query = supabase
    .from("matches")
    .select(
      "id, status, home_score, away_score, is_two_legged, tie_id, leg, decider_match_id, gameweek_id, created_at, competitions!inner(code, name, season_id), stages(name), rounds(number, label), groups(name), gameweeks(number), home:home_team_id(name), away:away_team_id(name)",
    )
    .eq("competitions.season_id", season.id);

  if (params.competition && params.competition !== "all") {
    query = query.eq("competition_id", params.competition);
  }
  if (params.status && params.status !== "all") {
    query = query.eq("status", params.status as "scheduled");
  }
  if (params.gameweek === "none") {
    query = query.is("gameweek_id", null);
  } else if (params.gameweek && params.gameweek !== "all") {
    query = query.eq("gameweek_id", params.gameweek);
  }

  /**
   * "Show me this club's matches", by name, from either side of the tie.
   *
   * The club names live on two separate joins, and PostgREST cannot `or` a
   * filter across two referenced tables in one go. Resolving the name to ids
   * first is one small extra query and an `in` on the columns that are
   * actually on `matches` — which is also the pair the indexes cover.
   */
  const search = (params.q ?? "").trim();
  if (search) {
    const { data: matched } = await supabase
      .from("teams")
      .select("id")
      .or(
        `name.ilike.${likePattern(search)},short_name.ilike.${likePattern(search)}`,
      );
    const ids = (matched ?? []).map((team) => team.id);
    // No club by that name means no match by that name — say so, rather than
    // dropping the filter and showing everything.
    const list =
      ids.length > 0 ? ids : ["00000000-0000-0000-0000-000000000000"];
    query = query.or(
      `home_team_id.in.(${list.join(",")}),away_team_id.in.(${list.join(",")})`,
    );
  }

  const { data: matches } = await query;

  /*
    Ordered here rather than in the database, and then paged.

    PostgREST cannot order parent rows by a joined column — asking it to sort
    by `gameweeks(number)` orders rows *within* the embed, which for a to-one
    join means nothing, and the list comes back with Gameweek 5 above Gameweek
    1. The order this page wants is Gameweek, then competition, then round, and
    all three live on other tables.

    So the season is fetched and sorted with the same tested comparator the
    public site uses, and the page is a slice of the ordered whole — which is
    the only kind of paging that is not a lie. At 190 rows the cost is the
    rows themselves, and the win is the 970kb of HTML that is no longer sent.
    A league ten times this size would have to move the order into SQL.
  */
  const rows = [...(matches ?? [])]
    .map((m) => ({
      ...m,
      order: {
        competitionCode: (m.competitions?.code ?? "VPL") as "VPL",
        gameweekNumber: m.gameweeks?.number ?? null,
        roundNumber: m.rounds?.number ?? null,
        createdAt: m.created_at,
        homeName: m.home?.name ?? null,
        awayName: m.away?.name ?? null,
        status: m.status,
      },
    }))
    .sort((a, b) =>
      compareAdminMatches(sort as (typeof ADMIN_MATCH_SORT)[number], ascending)(
        a.order,
        b.order,
      ),
    );

  /*
    Ties are listed but not counted. A two-legged tie has a row of its own
    holding the aggregate, and nobody played it — its two legs are the matches.
    Counting it would put the season one ahead of the football (0025).
  */
  const played = rows.filter((m) => !m.is_two_legged);

  /*
    The supermatches in this list.

    One is an ordinary knockout match in every way the eye can see; only a tie
    pointing at it as its decider says otherwise. Read off the rows already
    fetched — a season's ties and their deciders are all in here.
  */
  const deciders = new Set(rows.map((m) => m.decider_match_id).filter(Boolean));
  const unplayed = played.filter((m) => m.status === "scheduled").length;
  const filtered = Boolean(
    search || params.competition || params.status || params.gameweek,
  );
  const canEnterResults = can(actor, "results.enter");

  // The page, cut from the ordered whole.
  const from = (page - 1) * PER_PAGE;
  const pageRows = rows.slice(from, from + PER_PAGE);
  const hasMore = rows.length > from + PER_PAGE;

  // This list, as it stands, so a match page can send you back to it (A6).
  const here = listHref({
    q: search || undefined,
    competition: params.competition,
    status: params.status,
    gameweek: params.gameweek,
    sort: params.sort,
    dir: params.dir,
    page: params.page,
  });
  const matchHref = (id: string) => withFrom(`/admin/matches/${id}`, here);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Matches"
        description={
          <>
            {season.name} — {played.length} match
            {played.length === 1 ? "" : "es"}
            {unplayed > 0 ? `, ${unplayed} still to play` : ""}.{" "}
            {rows.length > PER_PAGE
              ? `Showing ${from + 1}–${Math.min(from + PER_PAGE, rows.length)} of ${rows.length} rows. `
              : ""}
            {canEnterResults ? "Open one to enter its result." : ""}
          </>
        }
      />

      <MatchFilters
        competitions={(competitions ?? [])
          .sort(
            (a, b) =>
              (COMPETITION_ORDER[a.code] ?? 9) -
              (COMPETITION_ORDER[b.code] ?? 9),
          )
          .map((c) => ({ value: c.id, label: `${c.code} — ${c.name}` }))}
        gameweeks={(gameweeks ?? []).map((gw) => ({
          value: gw.id,
          label: gw.name
            ? `GW${gw.number} — ${gw.name}`
            : `Gameweek ${gw.number}`,
        }))}
      />

      {search && hasAny && rows.length === 0 ? (
        <SearchNoMatches
          query={search}
          noun="matches"
          filtered={Boolean(params.competition || params.status || params.gameweek)}
        />
      ) : (
        <>
          {/* Phones get a card per match with one big button; the table starts at sm. */}
          <ul className="flex flex-col gap-3 sm:hidden">
            {pageRows.length > 0 ? (
              pageRows.map((match) => {
                const cardContext = [
                  match.competitions?.code,
                  match.gameweeks ? `GW${match.gameweeks.number}` : null,
                  match.stages?.name,
                  legLabel(match),
                ]
                  .filter(Boolean)
                  .join(" · ");
                const canScore = canEnterResults && !match.is_two_legged;
                return (
                  <li
                    key={match.id}
                    className="flex flex-col gap-3 rounded-xl bg-bg-elev p-4 shadow-e1"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 break-words font-medium text-fg">
                        {match.home?.name ?? "TBD"} vs {match.away?.name ?? "TBD"}
                      </p>
                      <Badge
                        variant={
                          match.status === "played" ? "default" : "secondary"
                        }
                      >
                        {statusLabel(match.status)}
                      </Badge>
                    </div>
                    <p className="text-small text-fg-muted">
                      {cardContext || "—"}
                      {match.status === "played"
                        ? ` · ${match.home_score ?? "–"}–${match.away_score ?? "–"}`
                        : ""}
                      {match.is_two_legged ? " · tie, scored on its legs" : ""}
                    </p>
                    <Button asChild className="w-full" variant={canScore ? "default" : "outline"}>
                      <Link href={matchHref(match.id)}>
                        {canScore
                          ? match.status === "played"
                            ? "Edit result"
                            : "Enter result"
                          : "Open"}
                      </Link>
                    </Button>
                  </li>
                );
              })
            ) : (
              <li className="rounded-xl bg-bg-elev shadow-e1">
                <EmptyState>
                  {page > 1
                    ? "Nothing on this page. Go back to the first one."
                    : filtered && hasAny
                      ? "No match for those filters. Clear them to see the whole season."
                      : "No matches in this season yet."}
                </EmptyState>
              </li>
            )}
          </ul>

          <div className="hidden overflow-x-auto rounded-xl bg-bg-elev shadow-e1 sm:block">
            <Table>
              <TableHeader>
                <MatchSortHeaders />
              </TableHeader>
              <TableBody>
                {pageRows.length > 0 ? (
                  pageRows.map((match) => {
                    const round = match.rounds
                      ? (match.rounds.label ?? `Round ${match.rounds.number}`)
                      : null;
                    const context = [
                      match.stages?.name,
                      round,
                      legLabel(match),
                      match.groups?.name,
                    ]
                      .filter(Boolean)
                      .join(" · ");
                    return (
                      <TableRow key={match.id}>
                        <TableCell>
                          <Badge variant="outline">
                            {match.competitions?.code}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Link
                            href={matchHref(match.id)}
                            className="font-medium text-fg hover:underline"
                          >
                            {match.home?.name ?? "TBD"} vs{" "}
                            {match.away?.name ?? "TBD"}
                          </Link>
                          {/*
                            A tie is a bracket node, not a game. Saying so here is
                            what stops an admin opening it expecting a score box —
                            the scores are on the two legs, which are rows of their
                            own further down the list.
                          */}
                          {match.is_two_legged ? (
                            <span className="ml-2 text-small text-fg-subtle">
                              tie · scored on its legs
                            </span>
                          ) : null}
                          {deciders.has(match.id) ? (
                            <span className="ml-2 text-small text-fg-subtle">
                              supermatch
                            </span>
                          ) : null}
                        </TableCell>
                        <TableCell className="text-fg-muted">
                          {context || "—"}
                        </TableCell>
                        <TableCell className="text-fg-muted">
                          {match.gameweeks ? `GW${match.gameweeks.number}` : "—"}
                        </TableCell>
                        <TableCell className="tnum text-center text-fg">
                          {match.status === "played"
                            ? `${match.home_score ?? "–"}–${match.away_score ?? "–"}`
                            : "—"}
                          {match.is_two_legged && match.status === "played" ? (
                            <span className="block text-small text-fg-subtle">
                              agg{match.decider_match_id ? ", supermatch" : ""}
                            </span>
                          ) : null}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              match.status === "played" ? "default" : "secondary"
                            }
                          >
                            {statusLabel(match.status)}
                          </Badge>
                        </TableCell>
                        <TableCell className={ACTION_CELL}>
                          <Button asChild variant="ghost" size="sm">
                            <Link href={matchHref(match.id)}>
                              {canEnterResults && !match.is_two_legged
                                ? match.status === "played"
                                  ? "Edit result"
                                  : "Enter result"
                                : "Open"}
                            </Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                ) : (
                  <TableRow>
                    <TableCell colSpan={7} className="p-0">
                      <EmptyState>
                        {page > 1
                          ? "Nothing on this page. Go back to the first one."
                          : filtered && hasAny
                            ? "No match for those filters. Clear them to see the whole season."
                            : "No matches in this season yet."}
                      </EmptyState>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      {/* Every filter carried across, so paging never quietly widens the list. */}
      <Pagination
        basePath="/admin/matches"
        page={page}
        hasMore={hasMore}
        params={{
          q: search || undefined,
          competition: params.competition,
          status: params.status,
          gameweek: params.gameweek,
          sort: sort === ADMIN_MATCH_SORT[0] ? undefined : sort,
          dir: dir === "asc" ? undefined : dir,
        }}
      />
    </div>
  );
}
