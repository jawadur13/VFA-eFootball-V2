import { requireAdmin, can } from "@/server/auth";
import { authedClient } from "@/server/db";
import { NoAccess } from "@/components/admin/no-access";
import { PageHeader } from "@/components/ui/page-header";
import { AuctionSetup, CreateAuction, type SetupLot } from "./setup";

export const metadata = { title: "Auction" };

export default async function AdminAuctionPage() {
  const actor = await requireAdmin();
  if (!can(actor, "auction.run")) return <NoAccess capability="auction.run" />;

  const supabase = await authedClient();
  const { data: auction } = await supabase
    .from("auctions")
    .select("id, season_id, status, timer_seconds, step_tenths, gap_seconds, seasons(name)")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const header = (
    <PageHeader
      title="Auction"
      description="Set up the Season 09 live auction: clubs, the player pool, the order, kept players and the timer."
    />
  );

  if (!auction) {
    const { data: season } = await supabase
      .from("seasons")
      .select("id, name")
      .neq("status", "completed")
      .order("number", { ascending: false })
      .limit(1)
      .maybeSingle();
    return (
      <div className="flex flex-col gap-6">
        {header}
        {season ? (
          <CreateAuction seasonId={season.id} seasonName={season.name} />
        ) : (
          <p className="text-body text-fg-muted">There is no open season to run an auction for.</p>
        )}
      </div>
    );
  }

  // One switch on status: the live desk (Task 12) and the review (Task 13) replace these lines.
  switch (auction.status) {
    case "live":
    case "paused":
      return (
        <div className="flex flex-col gap-6">
          {header}
          <p className="text-body text-fg-muted">
            The auction is running — the live desk arrives in the next update.
          </p>
        </div>
      );
    case "finished":
    case "confirmed":
      return (
        <div className="flex flex-col gap-6">
          {header}
          <p className="text-body text-fg-muted">Review and confirm arrives in the next update.</p>
        </div>
      );
  }

  const [{ data: teams }, { data: clubs }, { data: lots }] = await Promise.all([
    supabase.from("teams").select("id, name, manager_id").eq("status", "active").order("name"),
    supabase.from("auction_clubs").select("team_id").eq("auction_id", auction.id),
    supabase
      .from("auction_lots")
      .select("id, position, order_no, status, kept_team_id, keep_rank, players(name)")
      .eq("auction_id", auction.id)
      .order("order_no"),
  ]);

  const setupLots: SetupLot[] = (lots ?? []).map((l) => ({
    id: l.id,
    name: (l.players as { name: string } | null)?.name ?? "Unknown",
    position: l.position,
    status: l.status,
    keptTeamId: l.kept_team_id,
    keepRank: l.keep_rank,
  }));

  return (
    <div className="flex flex-col gap-6">
      {header}
      <AuctionSetup
        auction={{
          id: auction.id,
          seasonName: (auction.seasons as { name: string } | null)?.name ?? "",
          timerSeconds: auction.timer_seconds,
          stepTenths: auction.step_tenths,
          gapSeconds: auction.gap_seconds,
        }}
        teams={(teams ?? []).map((t) => ({
          id: t.id,
          name: t.name,
          hasManager: t.manager_id !== null,
        }))}
        clubIds={(clubs ?? []).map((c) => c.team_id)}
        lots={setupLots}
      />
    </div>
  );
}
