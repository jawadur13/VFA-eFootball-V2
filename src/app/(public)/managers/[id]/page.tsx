import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getManager,
  getTeamBySlug,
  getClubHistory,
} from "@/server/public/teams";
import { getCurrentSeason } from "@/server/public/seasons";
import { StatTile } from "@/components/ui/surface";
import { TeamCrest } from "@/components/public/team-crest";
import { Badge } from "@/components/ui/badge";
import { EntityHeader } from "@/components/ui/page-header";
import { ProfilePhoto } from "@/components/public/profile-photo";
import { SocialRow } from "@/components/public/social-row";
import { DEFAULT_OG_IMAGE, OG_BASE } from "@/lib/og";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const manager = await getManager(id);
  const title = `${manager?.name ?? "Manager"} — VFA`;
  const description = manager
    ? `${manager.name}${manager.nickname ? ` (${manager.nickname})` : ""} — VFA manager profile.`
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

export default async function ManagerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const manager = await getManager(id);
  if (!manager) notFound();

  const team = manager.teams;

  /*
    Their club's season, not theirs.

    Nothing in this database records who managed what and when —
    `season_team_snapshots` carries a `manager_id` and is empty, because it is
    only written when a season is closed and none has been closed since the
    column existed. So there is no such thing as "seasons managed", "win rate as
    a manager", or "clubs they have run", and inventing one out of the club's
    history would credit this manager with results from before they arrived.

    What is true and worth showing: this is the club they run, and this is how
    that club is doing. The heading says whose record it is.
  */
  const [season, club] = await Promise.all([
    getCurrentSeason(),
    team ? getTeamBySlug(team.slug) : Promise.resolve(null),
  ]);
  const history = club ? await getClubHistory(club.id) : null;
  const thisSeason = (history?.seasons ?? []).filter(
    (row) => row.seasonNumber === (season?.number ?? -1),
  );

  return (
    <div className="flex flex-col gap-6">
      <EntityHeader
        media={
          <ProfilePhoto
            src={manager.photo_url}
            fallback={manager.name.charAt(0)}
          />
        }
        title={
          <>
            {manager.name}
            {manager.nickname ? (
              <span className="ml-2 font-normal text-fg-muted">
                &ldquo;{manager.nickname}&rdquo;
              </span>
            ) : null}
          </>
        }
        meta={
          <>
            {team ? (
              <Link
                href={`/teams/${team.slug}`}
                className="flex items-center gap-2 text-accent-blue hover:underline"
              >
                <TeamCrest name={team.name} logoUrl={team.logo_url} size={20} />
                {team.name}
              </Link>
            ) : (
              <span>Not currently managing a club</span>
            )}
            {manager.status === "retired" ? (
              <Badge variant="outline">Retired</Badge>
            ) : null}
          </>
        }
      />

      {manager.bio ? (
        <p className="whitespace-pre-line text-fg-body">{manager.bio}</p>
      ) : null}

      <SocialRow socials={manager.socials} />

      {team && thisSeason.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-subtitle font-display text-fg">
            {team.name} this season
          </h2>
          {thisSeason.map((row) => (
            <div
              key={`${row.competitionCode}-${row.seasonId}`}
              className="flex flex-col gap-2"
            >
              <p className="flex flex-wrap items-center gap-2 text-body text-fg-muted">
                <Link
                  href={`/competitions/${row.competitionSlug}`}
                  className="text-accent-blue hover:underline"
                >
                  {row.competitionName}
                </Link>
                {row.rank ? <span>{ordinal(row.rank)}</span> : null}
                {row.honour ? (
                  <Badge>
                    {row.honour === "champion" ? "Champions" : "Runners-up"}
                  </Badge>
                ) : null}
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatTile label="Played" value={row.record.played} />
                <StatTile label="Won" value={row.record.won} />
                <StatTile label="Drawn" value={row.record.drawn} />
                <StatTile label="Lost" value={row.record.lost} />
              </div>
            </div>
          ))}
          <p className="text-small text-fg-subtle">
            The club&apos;s record, not a manager&apos;s: who ran a club in an
            earlier season was never recorded, so nothing here is a career
            total.
          </p>
        </section>
      ) : null}
    </div>
  );
}

/** 1st, 2nd, 3rd, 4th — for a league position. */
function ordinal(n: number): string {
  const rest = n % 100;
  if (rest >= 11 && rest <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}
