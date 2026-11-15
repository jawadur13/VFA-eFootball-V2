import Link from "next/link";
import { getManagerContext, getManagerOverview } from "@/server/manager";
import { MatchCard } from "@/components/public/match-card";
import { TeamCrest } from "@/components/public/team-crest";
import { EmptyState } from "@/components/public/empty-state";
import { Button } from "@/components/ui/button";
import { EntityHeader, PageHeader, SectionHeader } from "@/components/ui/page-header";
import { StatTile } from "@/components/ui/stat";
import { Badge } from "@/components/ui/badge";
import { AuctionBanner } from "./auction-banner";
import { NoClub } from "./no-club";
import { HonoursStrip } from "@/components/public/honours-strip";
import { PartnerCard } from "@/components/sponsor/partner";
import { StoreCard } from "@/components/sponsor/store";
import { sponsorShown, storeShown } from "@/lib/sponsor";

export const metadata = { title: { absolute: "Dashboard — VFA Manager" } };

export default async function DashboardPage() {
  const { managerName, team } = await getManagerContext();

  if (!team) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={`Welcome, ${managerName}`} />
        <NoClub />
      </div>
    );
  }

  const { season, standing, fixtures, results, squadSize, honours, nextUp } =
    await getManagerOverview(team.id);

  // Stored as `retired` for clubs, players and managers alike; only people
  // retire, so a club reads as inactive (docs/02-roles-permissions.md §4).
  const inactive = team.status === "retired";

  return (
    <div className="flex flex-col gap-8">
      <AuctionBanner />
      <EntityHeader
        media={<TeamCrest name={team.name} logoUrl={team.logoUrl} size={56} />}
        title={team.name}
        meta={
          <>
            <span>
              {managerName}
              {season ? ` · ${season.name}` : ""}
            </span>
            {inactive ? <Badge variant="outline">Inactive</Badge> : null}
          </>
        }
      />

      {/*
        Said here, because otherwise this page is simply empty and gives no
        reason. A manager whose club is inactive sees no fixture, no result and
        no league position, and until now nothing on their own dashboard
        explained why — the "Inactive" badge existed only on pages other people
        read.
      */}
      {inactive ? (
        <p className="rounded-lg border border-fg-subtle/30 bg-bg-elev px-4 py-3 text-body text-fg-muted">
          {team.name} is not in the current season, which is why there are no fixtures or
          results below. Everything the club has ever done is still on its public page,
          and you can still edit its branding and squad. An admin can bring it back at any
          time.
        </p>
      ) : null}

      <HonoursStrip honours={honours} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatTile
          label="League position"
          value={standing?.rank ?? "—"}
          hint={
            standing
              ? `${standing.points} pts from ${standing.played} played · ${standing.stages.competitions.name}`
              : season
                ? `Not in ${season.name}`
                : "No table yet"
          }
        />

        <StatTile
          label="Squad"
          value={squadSize}
          hint={
            <Button asChild variant="link" size="sm" className="h-auto p-0">
              <Link href="/dashboard/squad">View squad</Link>
            </Button>
          }
        />

        <StatTile
          label="Club branding"
          value={
            <span className="text-body text-fg-body">
              {team.bio ? "Bio set" : "No bio yet"}
            </span>
          }
          hint={
            <Button asChild variant="link" size="sm" className="h-auto p-0">
              <Link href="/dashboard/team">Edit branding</Link>
            </Button>
          }
        />
      </div>

      <section className="flex flex-col gap-3">
        <SectionHeader
          title="Next up"
          action={
            fixtures.length > 1 ? (
              <span className="text-small text-fg-subtle">{fixtures.length} to play</span>
            ) : null
          }
        />

        {/*
          What has happened the last times these two met. A fixture card says
          who and when; this says how it usually goes, and every match ever
          played was already in hand.
        */}
        {nextUp ? (
          <p className="text-body text-fg-muted">
            <span className="text-fg">{nextUp.opponentName}</span>
            {nextUp.record.played === 0
              ? " — you have never met."
              : ` — ${nextUp.record.played} meeting${nextUp.record.played === 1 ? "" : "s"}: ` +
                `${nextUp.record.won}W ${nextUp.record.drawn}D ${nextUp.record.lost}L, ` +
                `${nextUp.record.goalsFor}–${nextUp.record.goalsAgainst}.`}
          </p>
        ) : null}

        {fixtures.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {fixtures.map((match) => (
              <MatchCard key={match.id} match={match} contextClub={team.id} />
            ))}
          </div>
        ) : (
          <EmptyState>No fixtures scheduled for your club yet.</EmptyState>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <SectionHeader
          title="Results"
          action={
            results.length > 0 ? (
              <span className="text-small text-fg-subtle">
                {results.length} played, newest first
              </span>
            ) : null
          }
        />
        {results.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {results.map((match) => (
              <MatchCard key={match.id} match={match} contextClub={team.id} />
            ))}
          </div>
        ) : (
          <EmptyState>No results yet.</EmptyState>
        )}
      </section>

      {sponsorShown("dashboard") ? (
        <PartnerCard
          tagline="Keep your own budget as sharp as your squad's."
          pitch="Try {name}, free."
        />
      ) : null}
      {storeShown("dashboard") ? <StoreCard /> : null}
    </div>
  );
}
