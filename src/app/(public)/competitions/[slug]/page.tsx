import Image from "next/image";
import { notFound } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { COMPETITION_META, FORMAT_LABEL } from "@/lib/competitions";
import { getStandings, toPublicMatch } from "@/lib/public-queries";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { StandingsTable } from "@/components/public/standings-table";
import { MatchCard } from "@/components/public/match-card";
import { Bracket, type BracketMatch } from "@/components/public/bracket";

const MATCH_SELECT =
  "id, status, home_score, away_score, penalties, home_pens, away_pens, is_two_legged, created_at, stage_id, bracket_slot, winner_team_id, home_team_id, away_team_id, " +
  "competitions(code, slug), competition_weeks(number, name), " +
  "home:home_team_id(name, slug, logo_url), away:away_team_id(name, slug, logo_url)";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data } = await supabase
    .from("competitions")
    .select("name")
    .eq("slug", slug)
    .maybeSingle();
  return { title: `${data?.name ?? "Competition"} — VFA` };
}

export default async function CompetitionHubPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();

  const { data: competition } = await supabase
    .from("competitions")
    .select("id, code, name, slug, format, status")
    .eq("slug", slug)
    .maybeSingle();
  if (!competition) notFound();

  const meta = COMPETITION_META[competition.code];

  const [{ data: stages }, { data: rawMatches }] = await Promise.all([
    supabase
      .from("stages")
      .select("id, name, type, order, groups(id, name, order)")
      .eq("competition_id", competition.id)
      .order("order"),
    supabase
      .from("matches")
      .select(MATCH_SELECT)
      .eq("competition_id", competition.id)
      .order("created_at"),
  ]);

  const stageList = stages ?? [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const matches = (rawMatches as any[] | null) ?? [];

  const fixtures = matches
    .filter((m) => m.status !== "played")
    .map(toPublicMatch);
  const results = matches
    .filter((m) => m.status === "played")
    .map(toPublicMatch);

  // Standings: for league/group stages. Build per group where present.
  const tableStages = stageList.filter((s) => s.type !== "knockout");
  const standingsBlocks: {
    label: string;
    rows: Awaited<ReturnType<typeof getStandings>>;
  }[] = [];
  for (const stage of tableStages) {
    const groups = (stage.groups ?? []).sort((a, b) => a.order - b.order);
    if (groups.length > 0) {
      for (const g of groups) {
        standingsBlocks.push({
          label: `${stage.name} — ${g.name}`,
          rows: await getStandings(stage.id, competition.id, g.id),
        });
      }
    } else {
      standingsBlocks.push({
        label: tableStages.length > 1 ? stage.name : "Standings",
        rows: await getStandings(stage.id, competition.id),
      });
    }
  }

  // Bracket: knockout stages, ordered.
  const knockoutStages = stageList.filter((s) => s.type === "knockout");
  const bracketStages = knockoutStages.map((stage) => ({
    name: stage.name,
    matches: matches
      .filter((m) => m.stage_id === stage.id)
      .map<BracketMatch>((m) => ({
        id: m.id,
        bracketSlot: m.bracket_slot,
        stageName: stage.name,
        homeName: m.home?.name ?? null,
        awayName: m.away?.name ?? null,
        homeLogo: m.home?.logo_url ?? null,
        awayLogo: m.away?.logo_url ?? null,
        homeScore: m.home_score,
        awayScore: m.away_score,
        winnerTeamId: m.winner_team_id,
        homeTeamId: m.home_team_id,
        awayTeamId: m.away_team_id,
        status: m.status,
      })),
  }));

  const hasStandings = standingsBlocks.some((b) => b.rows.length > 0);
  const hasBracket = knockoutStages.length > 0;
  const showStandingsTab = competition.format !== "knockout";

  const defaultTab = showStandingsTab
    ? "standings"
    : hasBracket
      ? "bracket"
      : "fixtures";

  return (
    <div className="flex flex-col gap-6">
      <div
        className="flex items-center gap-4 rounded-2xl border border-border p-6"
        style={{
          background: `linear-gradient(120deg, ${meta.accentVar}22, var(--bg-elev))`,
        }}
      >
        <Image src={meta.logo} alt={competition.name} width={72} height={72} />
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-3xl font-bold text-fg">
            {competition.name}
          </h1>
          <div className="flex items-center gap-2">
            <span className="text-sm text-fg-muted">
              {FORMAT_LABEL[competition.format]}
            </span>
            <Badge
              variant={competition.status === "active" ? "default" : "outline"}
            >
              {competition.status}
            </Badge>
          </div>
        </div>
      </div>

      <Tabs defaultValue={defaultTab}>
        <TabsList>
          {showStandingsTab ? (
            <TabsTrigger value="standings">
              {standingsBlocks.length > 1 ? "Groups" : "Standings"}
            </TabsTrigger>
          ) : null}
          <TabsTrigger value="fixtures">Fixtures</TabsTrigger>
          <TabsTrigger value="results">Results</TabsTrigger>
          {hasBracket ? <TabsTrigger value="bracket">Bracket</TabsTrigger> : null}
        </TabsList>

        {showStandingsTab ? (
          <TabsContent value="standings" className="flex flex-col gap-6">
            {hasStandings ? (
              standingsBlocks.map((b) => (
                <div key={b.label} className="flex flex-col gap-2">
                  {standingsBlocks.length > 1 ? (
                    <h3 className="font-display text-sm font-bold text-fg-body">
                      {b.label}
                    </h3>
                  ) : null}
                  <StandingsTable rows={b.rows} />
                </div>
              ))
            ) : (
              <StandingsTable rows={[]} />
            )}
          </TabsContent>
        ) : null}

        <TabsContent value="fixtures">
          {fixtures.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {fixtures.map((m) => (
                <MatchCard key={m.id} match={m} />
              ))}
            </div>
          ) : (
            <EmptyState text="No upcoming fixtures." />
          )}
        </TabsContent>

        <TabsContent value="results">
          {results.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {results.map((m) => (
                <MatchCard key={m.id} match={m} />
              ))}
            </div>
          ) : (
            <EmptyState text="No results yet." />
          )}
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

function EmptyState({ text }: { text: string }) {
  return (
    <p className="rounded-lg border border-border bg-bg-elev p-6 text-center text-sm text-fg-muted">
      {text}
    </p>
  );
}
