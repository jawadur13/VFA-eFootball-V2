import Link from "next/link";
import { requireAdmin, can } from "@/server/auth";
import { authedClient } from "@/server/db";
import { getCurrentSeason } from "@/server/public/seasons";
import { MatchFilters } from "./match-filters";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/ui/page-header";
import { likePattern } from "@/lib/list-params";
import { EmptyState } from "@/components/public/empty-state";
import { byNumber } from "@/lib/match-order";
import { legLabel } from "@/lib/tie";

export const metadata = { title: "Matches — VFA Admin" };

const STATUS_LABEL: Record<string, string> = {
  scheduled: "Scheduled",
  live: "Live",
  played: "Played",
  postponed: "Postponed",
  bye: "BYE",
};

const COMPETITION_ORDER: Record<string, number> = { VPL: 1, VCL: 2, VCC: 3, VSS: 4 };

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
  }>;
}) {
  const actor = await requireAdmin();
  const params = await searchParams;
  const supabase = await authedClient();
  const season = await getCurrentSeason();

  if (!season) {
    return (
      <p className="rounded-xl bg-bg-elev shadow-e1 p-8 text-center text-fg-muted">
        No active season.
      </p>
    );
  }

  const [{ data: competitions }, { data: gameweeks }] = await Promise.all([
    supabase.from("competitions").select("id, code, name").eq("season_id", season.id),
    supabase
      .from("gameweeks")
      .select("id, number, name")
      .eq("season_id", season.id)
      .order("number"),
  ]);

  let query = supabase
    .from("matches")
    .select(
      "id, status, home_score, away_score, is_two_legged, tie_id, leg, decider_match_id, gameweek_id, competitions!inner(code, name, season_id), stages(name), rounds(number, label), groups(name), gameweeks(number), home:home_team_id(name), away:away_team_id(name)",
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
      .or(`name.ilike.${likePattern(search)},short_name.ilike.${likePattern(search)}`);
    const ids = (matched ?? []).map((team) => team.id);
    // No club by that name means no match by that name — say so, rather than
    // dropping the filter and showing everything.
    const list = ids.length > 0 ? ids : ["00000000-0000-0000-0000-000000000000"];
    query = query.or(
      `home_team_id.in.(${list.join(",")}),away_team_id.in.(${list.join(",")})`,
    );
  }

  const { data: matches } = await query;

  /*
    `byNumber`, not `(a ?? Infinity) - (b ?? Infinity)`.

    The subtraction form is NaN when both sides are missing, NaN is `!== 0`, so
    it returns NaN and every rule below it never runs. Two matches with no
    Gameweek is not a corner case — it is every match of every imported season,
    and it is why the public list once came back in no order at all. That
    comparator is written out and unit-tested in `match-order`; this list was
    still carrying the old form.
  */
  const rows = [...(matches ?? [])].sort((a, b) => {
    const gw = byNumber(a.gameweeks?.number ?? null, b.gameweeks?.number ?? null);
    if (gw !== 0) return gw;
    const comp =
      (COMPETITION_ORDER[a.competitions?.code ?? ""] ?? 9) -
      (COMPETITION_ORDER[b.competitions?.code ?? ""] ?? 9);
    if (comp !== 0) return comp;
    const round = byNumber(a.rounds?.number ?? null, b.rounds?.number ?? null);
    if (round !== 0) return round;
    return (a.home?.name ?? "").localeCompare(b.home?.name ?? "");
  });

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

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Matches"
        description={
          <>
            {season.name} — {played.length} match{played.length === 1 ? "" : "es"}
            {unplayed > 0 ? `, ${unplayed} still to play` : ""}.{" "}
            {canEnterResults ? "Open one to enter its result." : ""}
          </>
        }
      />

      <MatchFilters
        competitions={(competitions ?? [])
          .sort(
            (a, b) => (COMPETITION_ORDER[a.code] ?? 9) - (COMPETITION_ORDER[b.code] ?? 9),
          )
          .map((c) => ({ value: c.id, label: `${c.code} — ${c.name}` }))}
        gameweeks={(gameweeks ?? []).map((gw) => ({
          value: gw.id,
          label: gw.name ? `GW${gw.number} — ${gw.name}` : `Gameweek ${gw.number}`,
        }))}
      />

      <div className="overflow-x-auto rounded-xl bg-bg-elev shadow-e1">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">Comp</TableHead>
              <TableHead>Match</TableHead>
              <TableHead>Stage</TableHead>
              <TableHead className="w-28">Gameweek</TableHead>
              <TableHead className="w-20 text-center">Score</TableHead>
              <TableHead className="w-24">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length > 0 ? (
              rows.map((match) => {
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
                      <Badge variant="outline">{match.competitions?.code}</Badge>
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/admin/matches/${match.id}`}
                        className="font-medium text-fg hover:underline"
                      >
                        {match.home?.name ?? "TBD"} vs {match.away?.name ?? "TBD"}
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
                    <TableCell className="text-fg-muted">{context || "—"}</TableCell>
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
                        variant={match.status === "played" ? "default" : "secondary"}
                      >
                        {STATUS_LABEL[match.status] ?? match.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={6} className="p-0">
                  <EmptyState>
                    {filtered
                      ? "No match for those filters. Clear them to see the whole season."
                      : "No matches in this season yet."}
                  </EmptyState>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
