import Image from "next/image";
import Link from "next/link";
import { getStages, type Competition } from "@/server/public/competitions";
import { getCompetitionMatches } from "@/server/public/matches";
import { getCompetitionTables } from "@/server/public/standings";
import { COMPETITION_META, FORMAT_LABEL } from "@/lib/competitions";
import { games, isLeg } from "@/lib/tie";
import { bracketColumns } from "@/lib/bracket-rounds";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { StandingsTable } from "@/components/public/standings-table";
import { MatchList } from "@/components/public/match-list";
import { Bracket, type BracketMatch } from "@/components/public/bracket";
import { EmptyState } from "@/components/public/empty-state";
import { EntityHeader } from "@/components/ui/page-header";
import { getCompetitionAward } from "@/server/public/awards";
import { listSeasonHonours } from "@/server/public/honours";
import { getSeasonFinals } from "@/server/public/competitions";
import { CompetitionWinners } from "@/components/public/season/competition-winners";
import { PlayCircle, Star } from "lucide-react";

/**
 * One competition, live or archived.
 *
 * An archived season has no fixtures worth showing — every match was played —
 * so that tab is dropped rather than left empty (spec 07 §4).
 */
export async function CompetitionView({
  competition,
  seasonName,
  archived,
  explainer,
}: {
  competition: Competition;
  seasonName: string;
  archived: boolean;
  /** The page that shows how this competition's line-up came about: its draw or its bracket. */
  explainer?: { href: string; title: string; text: string };
}) {
  const meta = COMPETITION_META[competition.code];
  const [stages, matches, tables, award, seasonHonours, finals] = await Promise.all([
    getStages(competition.id),
    getCompetitionMatches(competition.id),
    getCompetitionTables(competition.id),
    getCompetitionAward(competition.id),
    listSeasonHonours(),
    getSeasonFinals(competition.seasonId),
  ]);
  const honours =
    seasonHonours
      .flatMap((season) => season.competitions)
      .find((entry) => entry.competitionId === competition.id) ?? null;

  /*
    This is the one reader that fetches ties as well as games, because it draws
    both: the bracket is made of ties, and the fixture and result lists are made
    of the matches people played. `games()` is the rule — see `@/lib/tie`.
  */
  const played = games(matches);
  const fixtures = played.filter((m) => m.status !== "played");
  const results = played.filter((m) => m.status === "played");

  const knockoutStages = stages.filter((s) => s.type === "knockout");
  // The bracket's nodes: a tie is one, and so is a single-match round. A leg
  // is not — it is half of a node already drawn.
  const nodes = matches.filter((m) => !isLeg(m));
  const bracketStages = bracketColumns(knockoutStages, nodes).map((column) => ({
    name: column.name,
    matches: column.matches.map<BracketMatch>((m) => ({
      id: m.id,
      bracketSlot: m.bracketSlot,
      homeName: m.homeName,
      awayName: m.awayName,
      homeLogo: m.homeLogo,
      awayLogo: m.awayLogo,
      homeFrom: m.homeFrom,
      awayFrom: m.awayFrom,
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      winnerTeamId: m.winnerTeamId,
      homeTeamId: m.homeTeamId,
      awayTeamId: m.awayTeamId,
      status: m.status,
    })),
  }));

  const showTables = competition.format !== "knockout";
  const showFixtures = !archived;
  const hasBracket = knockoutStages.length > 0;
  const defaultTab = showTables
    ? "standings"
    : hasBracket
      ? "bracket"
      : showFixtures
        ? "fixtures"
        : "results";

  return (
    <div className="flex flex-col gap-6">
      <EntityHeader
        accent={meta.accentVar}
        media={<Image src={meta.logo} alt="" width={72} height={72} />}
        title={competition.name}
        meta={
          <>
            <span>{FORMAT_LABEL[competition.format]}</span>
            <Badge variant={competition.status === "active" ? "default" : "outline"}>
              {competition.status}
            </Badge>
            <span className="text-fg-subtle">{seasonName}</span>
          </>
        }
      />

      {/* Written when the season closes, so a competition still in play has none of it. */}
      {honours ? (
        <CompetitionWinners
          champion={honours.champion}
          runnerUp={honours.runnerUp}
          topScorers={honours.topScorers}
          topAssisters={honours.topAssisters}
          final={finals.get(competition.id) ?? null}
          league={competition.format === "round_robin"}
        />
      ) : null}

      {/* Once the tournament has one — the honours board carries it too. */}
      {award ? (
        <Link
          href={`/players/${award.playerId}`}
          className="flex flex-wrap items-center gap-3 rounded-xl bg-bg-elev p-4 shadow-e1 transition-colors hover:bg-bg-hover"
        >
          <Star className="size-5 shrink-0 text-warning" aria-hidden="true" />
          <span className="text-small tracking-wide text-fg-subtle uppercase">
            Player of the tournament
          </span>
          <span className="text-subtitle font-display text-fg">{award.playerName}</span>
          {award.teamName ? (
            <span className="text-body text-fg-muted">{award.teamName}</span>
          ) : null}
          {award.note ? (
            <span className="w-full text-small text-fg-subtle">{award.note}</span>
          ) : null}
        </Link>
      ) : null}

      {explainer ? (
        <Link
          href={explainer.href}
          style={{ ["--comp" as string]: meta.accentVar }}
          className="comp-wash flex flex-wrap items-center gap-3 rounded-xl bg-bg-elev p-4 shadow-e1 transition-colors hover:bg-bg-hover"
        >
          <PlayCircle className="size-6 shrink-0 text-[color:var(--comp)]" aria-hidden="true" />
          <span className="flex min-w-0 flex-col">
            <span className="text-subtitle font-display text-fg">{explainer.title}</span>
            <span className="text-small text-fg-muted">{explainer.text}</span>
          </span>
          <span className="ml-auto text-body text-accent-blue" aria-hidden="true">
            →
          </span>
        </Link>
      ) : null}

      <Tabs defaultValue={defaultTab}>
        <TabsList>
          {showTables ? (
            <TabsTrigger value="standings">
              {tables.length > 1 ? "Groups" : "Standings"}
            </TabsTrigger>
          ) : null}
          {showFixtures ? <TabsTrigger value="fixtures">Fixtures</TabsTrigger> : null}
          <TabsTrigger value="results">Results</TabsTrigger>
          {hasBracket ? <TabsTrigger value="bracket">Bracket</TabsTrigger> : null}
        </TabsList>

        {showTables ? (
          <TabsContent value="standings" className="flex flex-col gap-6">
            {tables.length === 0 ? (
              <EmptyState>
                Standings appear once the stage is created and results are entered.
              </EmptyState>
            ) : (
              tables.map((table) => (
                <div key={table.label} className="flex flex-col gap-2">
                  {tables.length > 1 ? (
                    <h3 className="font-display text-body font-bold text-fg-body">
                      {table.label}
                    </h3>
                  ) : null}
                  <StandingsTable rows={table.rows} adjustments={table.adjustments} />
                </div>
              ))
            )}
          </TabsContent>
        ) : null}

        {showFixtures ? (
          <TabsContent value="fixtures">
            <MatchList matches={fixtures} empty="No upcoming fixtures." />
          </TabsContent>
        ) : null}

        <TabsContent value="results">
          <MatchList matches={results} empty="No results yet." />
        </TabsContent>

        {hasBracket ? (
          <TabsContent value="bracket">
            <Bracket stages={bracketStages} />
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  );
}
