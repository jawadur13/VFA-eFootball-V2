import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentSeason } from "@/server/public/seasons";
import { getPlayer } from "@/server/public/teams";
import { getPlayerStats, getPlayerMotmCount } from "@/server/public/stats";
import { getPlayerAwardCounts } from "@/server/public/awards";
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
import { EntityHeader } from "@/components/ui/page-header";
import { ProfilePhoto } from "@/components/public/profile-photo";
import { StatTile } from "@/components/ui/surface";
import { DEFAULT_OG_IMAGE, OG_BASE } from "@/lib/og";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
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
      ...OG_BASE,
      title,
      description,
      type: "profile",
      images: [DEFAULT_OG_IMAGE],
    },
  };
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
  const [stats, honours, motm, awards] = await Promise.all([
    season
      ? getPlayerStats(player.id, season.id)
      : Promise.resolve({ goals: 0, assists: 0, involvement: 0, perCompetition: [] }),
    getPlayerHonours(player.id),
    getPlayerMotmCount(player.id),
    getPlayerAwardCounts(player.id),
  ]);

  const team = player.teams;

  return (
    <div className="flex flex-col gap-6">
      <EntityHeader
        media={
          <ProfilePhoto
            src={player.photo_url}
            fallback={player.jersey_no ?? player.name.charAt(0)}
          />
        }
        title={player.name}
        meta={
          <>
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
          </>
        }
      />

      <HonoursStrip honours={honours} />

      {/*
        Two on a phone, three from 640px. At 360px three tracks leave 69px of
        content inside each tile, and "Involvement" is one unbreakable word
        about 76px wide — a grid track cannot shrink below that, so the row
        grew past the page and took the whole document sideways with it.
      */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatTile label="Goals" value={stats.goals} />
        <StatTile label="Assists" value={stats.assists} />
        <StatTile label="Involvement" value={stats.involvement} />
        {/*
          The only figure here that is not this season's, so it says so. Three
          season numbers beside a career total with nothing to tell them apart
          would be worse than not showing it.
        */}
        <StatTile
          label="Man of the match"
          value={motm}
          hint="All seasons"
          className="col-span-2 sm:col-span-1"
        />
        {/* Shown only where there is one, so a page is not four zeroes wide. */}
        {awards.week > 0 ? (
          <StatTile label="Player of the week" value={awards.week} hint="All seasons" />
        ) : null}
        {awards.tournament > 0 ? (
          <StatTile
            label="Player of the tournament"
            value={awards.tournament}
            hint="All seasons"
          />
        ) : null}
      </div>

      {stats.perCompetition.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-subtitle font-display text-fg">By competition</h2>
          <div className="overflow-x-auto rounded-xl bg-bg-elev shadow-e1">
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
