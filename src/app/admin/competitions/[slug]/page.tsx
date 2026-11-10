import { notFound } from "next/navigation";
import { requireAdmin, can } from "@/server/auth";
import { authedClient } from "@/server/db";
import { NoAccess } from "@/components/admin/no-access";
import { getCurrentSeason } from "@/server/public/seasons";
import { getCompetition } from "@/server/public/competitions";
import { statusLabel } from "@/lib/labels";
import { TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UrlTabs } from "@/components/ui/url-tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ConfigForm } from "./config-form";
import { ParticipantsManager } from "./participants-manager";
import { StagesManager } from "./stages-manager";
import { FixturesManager } from "./fixtures-manager";
import { PageHeader } from "@/components/ui/page-header";
import { participantCandidates } from "@/lib/participants";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  // The tab says the competition, not its slug (spec A19). Read through the
  // cached public helper: competitions are public rows at any status.
  const season = await getCurrentSeason();
  const competition = season ? await getCompetition(season.id, slug) : null;
  return { title: competition?.name ?? "Competition" };
}

type Config = { away_goals?: boolean; two_legged_ko?: boolean };

export default async function CompetitionDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const actor = await requireAdmin();
  if (!can(actor, "competitions.manage"))
    return <NoAccess capability="competitions.manage" />;
  const supabase = await authedClient();

  const season = await getCurrentSeason();
  if (!season) notFound();

  // Slugs repeat across seasons, so a competition is addressed by both (D15).
  const { data: competition } = await supabase
    .from("competitions")
    .select("id, code, name, slug, format, status, config")
    .eq("season_id", season.id)
    .eq("slug", slug)
    .maybeSingle();

  if (!competition) notFound();

  const [
    { data: allTeams },
    { data: participantRows },
    { data: stageRows },
    { data: matchRows },
    { data: gameweekRows },
  ] = await Promise.all([
    supabase.from("teams").select("id, name, status").order("name"),
    supabase
      .from("competition_teams")
      .select("id, team_id, teams(name)")
      .eq("competition_id", competition.id),
    supabase
      .from("stages")
      .select(
        "id, name, type, order, rounds(id, number, label), groups(id, name, order, group_teams(team_id, teams(name)))",
      )
      .eq("competition_id", competition.id)
      .order("order"),
    supabase
      .from("matches")
      .select(
        "id, status, home_score, away_score, bracket_slot, is_two_legged, leg, decider_match_id, stage_id, round_id, gameweek_id, stages(name), rounds(id, number, label), home:home_team_id(name), away:away_team_id(name)",
      )
      .eq("competition_id", competition.id)
      .order("created_at"),
    supabase
      .from("gameweeks")
      .select("id, number, name")
      .eq("season_id", season.id)
      .order("number"),
  ]);

  // Count matches per stage for the stage cards.
  const matchCountByStage = new Map<string, number>();
  const { data: stageMatchCounts } = await supabase
    .from("matches")
    .select("stage_id")
    .eq("competition_id", competition.id);
  for (const row of stageMatchCounts ?? []) {
    matchCountByStage.set(row.stage_id, (matchCountByStage.get(row.stage_id) ?? 0) + 1);
  }

  const participants = (participantRows ?? []).map((p) => ({
    id: p.id,
    team_id: p.team_id,
    team_name: p.teams?.name ?? "—",
  }));
  const participantTeams = participants.map((p) => ({
    id: p.team_id,
    name: p.team_name,
  }));

  /*
    The picker is given the clubs it may offer, not every club that exists.

    Filtering in the browser left all 41 in the payload for 24 on screen, which
    is both wasteful and a lie: a check looking for an inactive club found its
    name in the props and reported it as still listed.
  */
  const { candidates, hidden: hiddenCount } = participantCandidates(
    allTeams ?? [],
    new Set((participantRows ?? []).map((row) => row.team_id)),
  );

  const stages = (stageRows ?? []).map((s) => ({
    id: s.id,
    name: s.name,
    type: s.type,
    order: s.order,
    matchCount: matchCountByStage.get(s.id) ?? 0,
    rounds: (s.rounds ?? [])
      .sort((a, b) => a.number - b.number)
      .map((r) => ({ id: r.id, number: r.number, label: r.label })),
    groups: (s.groups ?? [])
      .sort((a, b) => a.order - b.order)
      .map((g) => ({
        id: g.id,
        name: g.name,
        teams: (g.group_teams ?? []).map((gt) => ({
          team_id: gt.team_id,
          team_name: gt.teams?.name ?? "—",
        })),
      })),
  }));

  const stageNameById = new Map(stages.map((s) => [s.id, s.name]));

  /*
    Which of these rows is a supermatch.

    A supermatch is an ordinary match — a Gameweek, a score, a place in both
    clubs' records — and the only thing that marks it is a tie pointing at it
    as its decider. Read from the rows already fetched rather than as another
    query: the link is inside this same competition by construction.
  */
  const deciders = new Set(
    (matchRows ?? []).map((m) => m.decider_match_id).filter(Boolean),
  );

  const matches = (matchRows ?? []).map((m) => ({
    id: m.id,
    stage_id: m.stage_id,
    stage_name: m.stages?.name ?? "—",
    round_id: m.round_id,
    round_label: m.rounds?.label ?? null,
    gameweek_id: m.gameweek_id,
    home_name: m.home?.name ?? null,
    away_name: m.away?.name ?? null,
    home_score: m.home_score,
    away_score: m.away_score,
    status: m.status,
    bracket_slot: m.bracket_slot,
    is_two_legged: m.is_two_legged,
    leg: m.leg,
    decided_by_supermatch: m.decider_match_id !== null,
    is_supermatch: deciders.has(m.id),
  }));
  void stageNameById;

  const stageOptions = stages.map((s) => ({
    id: s.id,
    name: s.name,
    type: s.type,
    rounds: s.rounds,
  }));

  const gameweekOptions = (gameweekRows ?? []).map((gw) => ({
    id: gw.id,
    label: gw.name ? `Gameweek ${gw.number} — ${gw.name}` : `Gameweek ${gw.number}`,
  }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={{ href: "/admin/competitions", label: "Competitions" }}
        title={competition.name}
        meta={
          <Badge variant={competition.status === "active" ? "default" : "outline"}>
            {statusLabel(competition.status)}
          </Badge>
        }
      />

      {/* Fixtures first (spec A19): it is the tab used every week; Settings is set once. */}
      <UrlTabs defaultValue="fixtures">
        <TabsList>
          <TabsTrigger value="fixtures">Fixtures ({matches.length})</TabsTrigger>
          <TabsTrigger value="participants">
            Participants ({participants.length})
          </TabsTrigger>
          <TabsTrigger value="stages">Stages</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="settings">
          <Card>
            <CardHeader>
              <CardTitle>Settings</CardTitle>
            </CardHeader>
            <CardContent>
              <ConfigForm
                competition={{
                  id: competition.id,
                  slug: competition.slug,
                  code: competition.code,
                  format: competition.format,
                  status: competition.status,
                  config: competition.config as Config | null,
                }}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="participants">
          <Card>
            <CardHeader>
              <CardTitle>Participating teams</CardTitle>
            </CardHeader>
            <CardContent>
              <ParticipantsManager
                competitionId={competition.id}
                slug={competition.slug}
                participants={participants}
                candidates={candidates}
                hiddenCount={hiddenCount}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="stages">
          <Card>
            <CardHeader>
              <CardTitle>Stages &amp; groups</CardTitle>
            </CardHeader>
            <CardContent>
              <StagesManager
                competitionId={competition.id}
                slug={competition.slug}
                competitionCode={competition.code}
                competitionFormat={competition.format}
                participants={participantTeams}
                stages={stages}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="fixtures">
          <Card>
            <CardHeader>
              <CardTitle>Fixtures &amp; bracket</CardTitle>
            </CardHeader>
            <CardContent>
              <FixturesManager
                competitionId={competition.id}
                slug={competition.slug}
                stages={stageOptions}
                participants={participantTeams}
                matches={matches}
                gameweeks={gameweekOptions}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </UrlTabs>
    </div>
  );
}
