import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { toPublicMatch } from "@/lib/public-queries";
import { TeamCrest } from "@/components/public/team-crest";
import { MatchCard } from "@/components/public/match-card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";

const MATCH_SELECT =
  "id, status, home_score, away_score, penalties, home_pens, away_pens, is_two_legged, created_at, " +
  "competitions(code, slug), competition_weeks(number, name), " +
  "home:home_team_id(name, slug, logo_url), away:away_team_id(name, slug, logo_url)";

const POSITION_ORDER: Record<string, number> = { GK: 0, DF: 1, MF: 2, FW: 3 };

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data } = await supabase
    .from("teams")
    .select("name")
    .eq("slug", slug)
    .maybeSingle();
  return { title: `${data?.name ?? "Team"} — VFA` };
}

export default async function TeamProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();

  const { data: team } = await supabase
    .from("teams")
    .select(
      "id, name, short_name, slug, logo_url, bio, socials, founded, managers(id, name, nickname)",
    )
    .eq("slug", slug)
    .maybeSingle();
  if (!team) notFound();

  const manager = Array.isArray(team.managers)
    ? team.managers[0]
    : team.managers;

  const [{ data: players }, { data: rawMatches }] = await Promise.all([
    supabase
      .from("players")
      .select("id, name, position, jersey_no, rating")
      .eq("team_id", team.id),
    supabase
      .from("matches")
      .select(MATCH_SELECT)
      .or(`home_team_id.eq.${team.id},away_team_id.eq.${team.id}`)
      .order("created_at"),
  ]);

  const squad = (players ?? []).sort((a, b) => {
    const pa = POSITION_ORDER[a.position] ?? 9;
    const pb = POSITION_ORDER[b.position] ?? 9;
    if (pa !== pb) return pa - pb;
    return (a.jersey_no ?? 99) - (b.jersey_no ?? 99);
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const matches = ((rawMatches as any[] | null) ?? []).map(toPublicMatch);
  const fixtures = matches.filter((m) => m.status !== "played");
  const results = matches.filter((m) => m.status === "played");

  const socials = (team.socials ?? {}) as Record<string, string>;
  const socialEntries = Object.entries(socials).filter(([, v]) => v);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-4 rounded-2xl border border-border bg-bg-elev p-6">
        <TeamCrest name={team.name} logoUrl={team.logo_url} size={72} />
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-3xl font-bold text-fg">
            {team.name}
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-sm text-fg-muted">
            <span>{team.short_name}</span>
            {manager ? (
              <Link
                href={`/managers/${manager.id}`}
                className="text-accent-blue hover:underline"
              >
                {manager.name}
                {manager.nickname ? ` “${manager.nickname}”` : ""}
              </Link>
            ) : null}
            {team.founded ? <span>Est. {team.founded}</span> : null}
          </div>
        </div>
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="squad">Squad ({squad.length})</TabsTrigger>
          <TabsTrigger value="fixtures">Fixtures</TabsTrigger>
          <TabsTrigger value="results">Results</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="flex flex-col gap-4">
          {team.bio ? (
            <p className="whitespace-pre-line text-fg-body">{team.bio}</p>
          ) : (
            <p className="text-fg-muted">No club bio yet.</p>
          )}
          {socialEntries.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {socialEntries.map(([k, v]) => (
                <a
                  key={k}
                  href={v}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full border border-border px-3 py-1 text-sm text-accent-blue hover:bg-bg-elev"
                >
                  {k}
                </a>
              ))}
            </div>
          ) : null}
        </TabsContent>

        <TabsContent value="squad">
          {squad.length > 0 ? (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {squad.map((p) => (
                <Link
                  key={p.id}
                  href={`/players/${p.id}`}
                  className="flex items-center justify-between rounded-lg border border-border bg-bg-elev px-3 py-2 hover:bg-bg-hover"
                >
                  <span className="flex items-center gap-3">
                    <span className="tnum w-6 text-center text-fg-subtle">
                      {p.jersey_no ?? "–"}
                    </span>
                    <span className="text-fg">{p.name}</span>
                  </span>
                  <Badge variant="secondary">{p.position}</Badge>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState text="No players in the squad yet." />
          )}
        </TabsContent>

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
