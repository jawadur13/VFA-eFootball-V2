import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentSeason } from "@/server/public/seasons";
import { getTeamBySlug, getSquad } from "@/server/public/teams";
import { getTeamMatches } from "@/server/public/matches";
import { getTeamHonours } from "@/server/public/honours";
import { HonoursStrip } from "@/components/public/honours-strip";
import { TeamCrest } from "@/components/public/team-crest";
import { MatchList } from "@/components/public/match-list";
import { EmptyState } from "@/components/public/empty-state";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const team = await getTeamBySlug(slug);
  return {
    title: `${team?.name ?? "Team"} — VFA`,
    description: team?.bio ?? undefined,
    // The crest becomes the tab icon; clubs without one fall back to the VFA mark.
    icons: { icon: team?.logo_url ?? "/icon.png" },
    openGraph: {
      title: team?.name,
      description: team?.bio ?? undefined,
      images: team?.logo_url ? [team.logo_url] : undefined,
    },
  };
}

export default async function TeamProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const team = await getTeamBySlug(slug);
  if (!team) notFound();

  const season = await getCurrentSeason();
  const [squad, matches, honours] = await Promise.all([
    getSquad(team.id),
    season ? getTeamMatches(team.id, season.id) : Promise.resolve([]),
    getTeamHonours(team.id),
  ]);

  const fixtures = matches.filter((m) => m.status !== "played");
  const results = matches.filter((m) => m.status === "played");

  const manager = team.managers;
  const socials = (team.socials ?? {}) as Record<string, string>;
  const socialEntries = Object.entries(socials).filter(([, value]) => value);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-bg-elev p-6">
        <TeamCrest name={team.name} logoUrl={team.logo_url} size={72} />
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-2xl font-bold break-words text-fg sm:text-3xl">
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
                {manager.nickname ? ` (${manager.nickname})` : ""}
              </Link>
            ) : null}
            {team.founded ? <span>Est. {team.founded}</span> : null}
            {team.status === "retired" ? (
              <Badge variant="outline">Retired</Badge>
            ) : null}
          </div>
        </div>
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="max-w-full overflow-x-auto">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="squad">Squad ({squad.length})</TabsTrigger>
          <TabsTrigger value="fixtures">Fixtures</TabsTrigger>
          <TabsTrigger value="results">Results</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="flex flex-col gap-4">
          <HonoursStrip honours={honours} />
          {team.bio ? (
            <p className="whitespace-pre-line text-fg-body">{team.bio}</p>
          ) : (
            <p className="text-fg-muted">No club bio yet.</p>
          )}
          {socialEntries.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {socialEntries.map(([key, value]) => (
                <a
                  key={key}
                  href={value}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-md border border-border px-3 py-1.5 text-sm text-fg-body hover:bg-bg-hover"
                >
                  {key}
                </a>
              ))}
            </div>
          ) : null}
        </TabsContent>

        <TabsContent value="squad">
          {squad.length === 0 ? (
            <EmptyState>No players on the roster yet.</EmptyState>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">#</TableHead>
                    <TableHead>Player</TableHead>
                    <TableHead className="w-16">Pos</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {squad.map((player) => (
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
                        <Badge variant="outline">{player.position}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="fixtures">
          <MatchList matches={fixtures} empty="No upcoming fixtures." />
        </TabsContent>

        <TabsContent value="results">
          <MatchList matches={results} empty="No results yet." />
        </TabsContent>
      </Tabs>
    </div>
  );
}
