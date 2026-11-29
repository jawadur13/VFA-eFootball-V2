import { atLeastOne, isNoParam } from "@/lib/static-params";
import { getFriendlyData } from "@/server/public/friendlies";
import { ScopeSwitch } from "@/components/public/scope-switch";
import { addTally, managerFriendlyTally } from "@/lib/friendlies";
import type { Tally } from "@/lib/head-to-head";
import { PageContainer } from "@/components/ui/page-container";
import { JsonLd } from "@/components/json-ld";
import { Breadcrumbs } from "@/components/web-shell/breadcrumbs";
import { person } from "@/lib/structured-data";
import { listManagers } from "@/server/public/teams";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getManager,
  getTeamBySlug,
  getClubHistory,
  getManagedClubs,
} from "@/server/public/teams";
import { getCurrentSeason } from "@/server/public/seasons";
import { StatTile } from "@/components/ui/stat";
import { TeamCrest } from "@/components/public/team-crest";
import { Badge } from "@/components/ui/badge";
import { ProfileCard, ProfileLayout } from "@/components/public/profile-layout";
import { initialsOf } from "@/components/public/player-avatar.logic";
import { ScreenTitle } from "@/components/app-shell/screen-title";
import { ProfilePhoto } from "@/components/public/profile-photo";
import { SocialRow } from "@/components/public/social-row";
import { ordinal, seasonLabel } from "@/lib/labels";
import { tenureRecord } from "@/lib/manager-tenure";
import { DEFAULT_OG_IMAGE, OG_BASE } from "@/lib/og";

export async function generateStaticParams() {
  return atLeastOne(
    (await listManagers())
      .filter((manager) => !manager.retired)
      .map((manager) => ({ id: manager.id })),
    "id",
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (isNoParam(id)) return {};
  const manager = await getManager(id);
  const title = `${manager?.name ?? "Manager"}`;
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
  if (isNoParam(id)) notFound();
  const [manager, season, clubs] = await Promise.all([
    getManager(id),
    getCurrentSeason(),
    getManagedClubs(id),
  ]);
  if (!manager) notFound();

  const team = manager.teams;

  /*
    Two different things, and the difference matters.

    `clubs` is what this manager has run and when — real, now that
    `season_team_snapshots` is filled in for the retired clubs. It says which
    seasons, not how those seasons went.

    The record below is still the *club's*, not theirs. Knowing somebody had a
    club in Season 4 is not the same as knowing they had it for every match of
    it, and a "win rate as a manager" built on that would be a guess wearing a
    number. The heading says whose record it is.
  */
  const club = team ? await getTeamBySlug(team.slug) : null;
  /*
    The section earns its place only when there is history the header does not
    already show — but once it is there it lists every club, current one
    included. A list headed "Clubs run" that omits the club they run reads as a
    mistake, whatever the header says a few lines above it.
  */
  const past = clubs.some((c) => c.seasons.length > 0) ? clubs : [];
  const history = club ? await getClubHistory(club.id) : null;
  /*
    The manager's own figures: the club's record for each season they held it
    (snapshots), plus the live season for the club they run now. Every club's
    history is an existing cached read, so this is no new query.
  */
  const histories = await Promise.all(
    clubs.map(async (c) => [c.teamId, (await getClubHistory(c.teamId)).seasons] as const),
  );
  const tenure = tenureRecord(clubs, Object.fromEntries(histories), season?.number ?? null);
  // Friendlies of those clubs in those seasons (0057): counted by default, with a switch.
  const friendlyRecord = managerFriendlyTally((await getFriendlyData()).friendlies, clubs);
  const recordTiles = (t: Tally) => (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <StatTile label="Played" value={t.played} />
      <StatTile label="Won" value={t.won} />
      <StatTile label="Drawn" value={t.drawn} />
      <StatTile label="Lost" value={t.lost} />
    </div>
  );
  const thisSeason = (history?.seasons ?? []).filter(
    (row) => row.seasonNumber === (season?.number ?? -1),
  );

  return (
    <PageContainer kind="dashboard">
      <div className="flex flex-col gap-6">
        <ScreenTitle title={manager.name} />
        <Breadcrumbs items={[{ label: "Managers", href: "/managers" }, { label: manager.name }]} />
        <JsonLd
          data={person({
            path: `/managers/${manager.id}`,
            name: manager.name,
            photoUrl: manager.photo_url,
            description: manager.bio,
            teamName: team?.name,
          })}
        />
        <ProfileLayout
          aside={
            <ProfileCard
              media={
                <ProfilePhoto
                  src={manager.photo_url}
                  fallback={initialsOf(manager.name)}
                  size={80}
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
                  {manager.status === "retired" ? <Badge variant="outline">Retired</Badge> : null}
                </>
              }
              facts={[
                { label: "Clubs run", value: clubs.length },
                { label: "Seasons", value: clubs.reduce((n, c) => n + c.seasons.length, 0) },
              ]}
            >
              <SocialRow socials={manager.socials} />
            </ProfileCard>
          }
        >
          {manager.bio ? (
            <p className="whitespace-pre-line text-fg-body">{manager.bio}</p>
          ) : null}

          {past.length > 0 ? (
            <section className="flex flex-col gap-3">
              <h2 className="text-subtitle font-display text-fg">Clubs run</h2>
              <ul className="flex flex-col gap-2">
                {past.map((club) => (
                  <li
                    key={club.teamId}
                    className="flex flex-wrap items-center gap-2 text-body text-fg-body"
                  >
                    <TeamCrest name={club.name} logoUrl={club.logoUrl} size={20} />
                    {club.slug ? (
                      <Link
                        href={`/teams/${club.slug}`}
                        className="text-accent-blue hover:underline"
                      >
                        {club.name}
                      </Link>
                    ) : (
                      <span>{club.name}</span>
                    )}
                    {club.current ? <Badge>Current</Badge> : null}
                    {club.seasons.length > 0 ? (
                      <span className="text-fg-muted">
                        {club.seasons.length === 1
                          ? `Season ${club.seasons[0]}`
                          : `Seasons ${[...club.seasons].reverse().join(", ")}`}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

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
                The club&apos;s record, not a manager&apos;s. Which seasons somebody
                had a club is on record; how much of each season they were there for
                is not, so nothing here is a career total.
              </p>
            </section>
          ) : null}
          <section data-slot="manager-record" className="flex flex-col gap-3 rounded-xl bg-bg-elev p-4 shadow-e1 sm:p-5">
            <h2 className="text-subtitle font-display text-fg">Record and honours</h2>
            {tenure.record.played > 0 || friendlyRecord.played > 0 || tenure.trophies.length > 0 ? (
              <>
                <ScopeSwitch
                  label="Matches counted in the record"
                  views={{
                    all: recordTiles(addTally(tenure.record, friendlyRecord)),
                    official: recordTiles(tenure.record),
                    friendly: recordTiles(friendlyRecord),
                  }}
                />
                {tenure.trophies.length > 0 ? (
                  <ul className="flex flex-col gap-1">
                    {tenure.trophies.map((t) => (
                      <li
                        key={`${t.seasonNumber}-${t.competitionName}-${t.clubName}`}
                        className="flex flex-wrap items-center gap-2 text-body text-fg-body"
                      >
                        <Badge>Champions</Badge>
                        <span>
                          {t.competitionName} · {seasonLabel(t.seasonNumber)} · {t.clubName}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-body text-fg-muted">No trophies yet.</p>
                )}
                {tenure.runnersUp > 0 ? (
                  <p className="text-small text-fg-subtle">
                    Runners-up {tenure.runnersUp} time{tenure.runnersUp === 1 ? "" : "s"}.
                  </p>
                ) : null}
                <p className="max-w-prose text-small text-fg-subtle">
                  Across {tenure.seasons} club season{tenure.seasons === 1 ? "" : "s"} held. This is the
                  club&apos;s record for those seasons: a change of manager part-way through a season is not
                  recorded, so it is not a count of matches in charge.
                </p>
              </>
            ) : (
              <p className="max-w-prose text-body text-fg-muted">
                No matches are on record for the seasons this manager has held a club.
              </p>
            )}
          </section>
        </ProfileLayout>
      </div>
    </PageContainer>
  );
}
