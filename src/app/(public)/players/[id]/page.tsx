import Link from "next/link";
import { RemoteImage } from "@/components/public/remote-image";
import { notFound } from "next/navigation";
import { getCurrentSeason } from "@/server/public/seasons";
import { getPlayer } from "@/server/public/teams";
import { getPlayerStats } from "@/server/public/stats";
import { getPlayerHonours } from "@/server/public/honours";
import { HonoursStrip } from "@/components/public/honours-strip";
import { TeamCrest } from "@/components/public/team-crest";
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
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const player = await getPlayer(id);
  const title = `${player?.name ?? "Player"} — VFA`;
  const description = player
    ? `${player.name} — ${player.position}${player.teams?.name ? ` for ${player.teams.name}` : ""}. Goals, assists and honours.`
    : undefined;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "profile",
      images: player?.photo_url ? [player.photo_url] : undefined,
    },
  };
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-border bg-bg-elev p-4">
      <span className="text-xs text-fg-muted">{label}</span>
      <span className="tnum font-display text-2xl font-bold text-fg">{value}</span>
    </div>
  );
}

export default async function PlayerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const player = await getPlayer(id);
  if (!player) notFound();

  const season = await getCurrentSeason();
  const [stats, honours] = await Promise.all([
    season
      ? getPlayerStats(player.id, season.id)
      : Promise.resolve({ goals: 0, assists: 0, involvement: 0, perCompetition: [] }),
    getPlayerHonours(player.id),
  ]);

  const team = player.teams;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-bg-elev p-6">
        {player.photo_url ? (
          <RemoteImage
            src={player.photo_url}
            alt=""
            width={80}
            height={80}
            className="size-20 rounded-full object-cover"
          />
        ) : (
          <span className="flex size-20 items-center justify-center rounded-full border border-border bg-bg-hover font-display text-2xl font-bold text-fg-body">
            {player.jersey_no ?? player.name.charAt(0)}
          </span>
        )}
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-2xl font-bold break-words text-fg sm:text-3xl">
            {player.name}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-fg-muted">
            <Badge variant="outline">{player.position}</Badge>
            {player.jersey_no ? <span>#{player.jersey_no}</span> : null}
            {team ? (
              <Link
                href={`/teams/${team.slug}`}
                className="flex items-center gap-2 text-accent-blue hover:underline"
              >
                <TeamCrest name={team.name} logoUrl={team.logo_url} size={18} />
                {team.name}
              </Link>
            ) : (
              <span>No club — free agent</span>
            )}
          </div>
        </div>
      </div>

      <HonoursStrip honours={honours} />

      <div className="grid grid-cols-3 gap-3">
        <StatCard label="Goals" value={stats.goals} />
        <StatCard label="Assists" value={stats.assists} />
        <StatCard label="Involvement" value={stats.involvement} />
      </div>

      {stats.perCompetition.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-xl font-bold text-fg">By competition</h2>
          <div className="overflow-x-auto rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Competition</TableHead>
                  <TableHead className="text-center">Goals</TableHead>
                  <TableHead className="text-center">Assists</TableHead>
                  <TableHead className="text-center">Involvement</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stats.perCompetition.map((row) => (
                  <TableRow key={row.slug}>
                    <TableCell>
                      <Link
                        href={`/competitions/${row.slug}`}
                        className="text-fg hover:underline"
                      >
                        {row.name}
                      </Link>
                    </TableCell>
                    <TableCell className="tnum text-center font-semibold text-fg">
                      {row.goals}
                    </TableCell>
                    <TableCell className="tnum text-center">{row.assists}</TableCell>
                    <TableCell className="tnum text-center">
                      {row.goals + row.assists}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
