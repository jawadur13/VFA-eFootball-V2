import Image from "next/image";
import { notFound } from "next/navigation";
import { getCurrentSeason } from "@/server/public/seasons";
import { getCompetition, getStages } from "@/server/public/competitions";
import { getCompetitionMatches } from "@/server/public/matches";
import { getCompetitionTables } from "@/server/public/standings";
import { COMPETITION_META, FORMAT_LABEL } from "@/lib/competitions";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { StandingsTable } from "@/components/public/standings-table";
import { MatchList } from "@/components/public/match-list";
import { Bracket, type BracketMatch } from "@/components/public/bracket";
import { EmptyState } from "@/components/public/empty-state";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const season = await getCurrentSeason();
  const competition = season ? await getCompetition(season.id, slug) : null;
  return {
    title: `${competition?.name ?? "Competition"} — VFA`,
    icons: { icon: competition ? `/icons/${competition.slug}.png` : "/icon.png" },
  };
}

export default async function CompetitionHubPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const season = await getCurrentSeason();
  if (!season) notFound();

  const competition = await getCompetition(season.id, slug);
  if (!competition) notFound();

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
  const hasBracket = knockoutStages.length > 0;
  const defaultTab = showTables ? "standings" : hasBracket ? "bracket" : "fixtures";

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
            <span className="text-sm text-fg-muted">
              {FORMAT_LABEL[competition.format]}
            </span>
            <Badge variant={competition.status === "active" ? "default" : "outline"}>
              {competition.status}
            </Badge>
            <span className="text-sm text-fg-subtle">{season.name}</span>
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
          <TabsTrigger value="fixtures">Fixtures</TabsTrigger>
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
                    <h3 className="font-display text-sm font-bold text-fg-body">
                      {table.label}
                    </h3>
                  ) : null}
                  <StandingsTable rows={table.rows} />
                </div>
              ))
            )}
          </TabsContent>
        ) : null}

        <TabsContent value="fixtures">
          <MatchList matches={fixtures} empty="No upcoming fixtures." />
        </TabsContent>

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
