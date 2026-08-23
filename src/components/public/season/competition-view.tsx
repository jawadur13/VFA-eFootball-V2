import Image from "next/image";
import { getStages, type Competition } from "@/server/public/competitions";
import { getCompetitionMatches } from "@/server/public/matches";
import { getCompetitionTables } from "@/server/public/standings";
import { COMPETITION_META, FORMAT_LABEL } from "@/lib/competitions";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { StandingsTable } from "@/components/public/standings-table";
import { MatchList } from "@/components/public/match-list";
import { Bracket, type BracketMatch } from "@/components/public/bracket";
import { EmptyState } from "@/components/public/empty-state";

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
}: {
  competition: Competition;
  seasonName: string;
  archived: boolean;
}) {
  const meta = COMPETITION_META[competition.code];
  const [stages, matches, tables] = await Promise.all([
    getStages(competition.id),
    getCompetitionMatches(competition.id),
    getCompetitionTables(competition.id),
  ]);

  const fixtures = matches.filter((m) => m.status !== "played");
  const results = matches.filter((m) => m.status === "played");

  const knockoutStages = stages.filter((s) => s.type === "knockout");
  const bracketStages = knockoutStages.map((stage) => ({
    name: stage.name,
    matches: matches
      .filter((m) => m.stageId === stage.id)
      .map<BracketMatch>((m) => ({
        id: m.id,
        bracketSlot: m.bracketSlot,
        stageName: stage.name,
        homeName: m.homeName,
        awayName: m.awayName,
        homeLogo: m.homeLogo,
        awayLogo: m.awayLogo,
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
      <div
        className="flex flex-wrap items-center gap-4 rounded-2xl border border-border p-6"
        style={{
          background: `linear-gradient(120deg, ${meta.accentVar}22, var(--bg-elev))`,
        }}
      >
        <Image src={meta.logo} alt="" width={72} height={72} />
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-2xl font-bold break-words text-fg sm:text-3xl">
            {competition.name}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-body text-fg-muted">
              {FORMAT_LABEL[competition.format]}
            </span>
            <Badge variant={competition.status === "active" ? "default" : "outline"}>
              {competition.status}
            </Badge>
            <span className="text-body text-fg-subtle">{seasonName}</span>
          </div>
        </div>
      </div>

      <Tabs defaultValue={defaultTab}>
        <TabsList className="max-w-full overflow-x-auto">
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
