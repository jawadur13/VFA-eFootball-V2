import { Suspense } from "react";
import { requireAdmin, can } from "@/server/auth";
import { authedClient } from "@/server/db";
import { NoAccess } from "@/components/admin/no-access";
import { PageHeader } from "@/components/ui/page-header";
import { AdminDesk } from "@/features/auction-live/components/AdminDesk";
import { AuctionReview, type ReviewLot, type ReviewRelease } from "./review";
import { AuctionSetup, CreateAuction, type SetupLot } from "./setup";

export const metadata = { title: "Auction" };

/**
 * How many clubs starred each player ("★ N"), through the admin-only summary
 * (migration 0054): counts per player, never who. Read with the admin's own
 * session. Optional: an error, or the function not being there yet, leaves
 * the map empty and the setup shows no badges, never an error.
 */
async function shortlistSummary(
  supabase: Awaited<ReturnType<typeof authedClient>>,
  auctionId: string,
): Promise<Map<string, number>> {
  try {
    const { data, error } = await supabase.rpc("auction_shortlist_summary", { p_auction: auctionId });
    if (error || !data) return new Map();
    return new Map(data.filter((r) => r.clubs > 0).map((r) => [r.player_id, r.clubs]));
  } catch {
    return new Map();
  }
}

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
          <AdminDesk auctionId={auction.id} />
        </div>
      );
    case "finished":
    case "confirmed": {
      const [stateRes, lotsRes, teamsRes, eventRes] = await Promise.all([
        supabase.rpc("auction_club_state", { p_auction: auction.id }),
        supabase
          .from("auction_lots")
          .select("id, player_id, status, position, kept_team_id, sold_team_id, sold_price_tenths, keep_rank, order_no, players(name)")
          .eq("auction_id", auction.id)
          .order("order_no"),
        supabase.from("teams").select("id, name"),
        supabase
          .from("auction_events")
          .select("payload")
          .eq("auction_id", auction.id)
          .eq("kind", "confirm")
          .order("at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);
      const seasonName = (auction.seasons as { name: string } | null)?.name ?? "";
      const names = new Map((teamsRes.data ?? []).map((t) => [t.id, t.name]));
      const state = stateRes.data ?? [];
      const allLots = lotsRes.data ?? [];
      const squadLots: ReviewLot[] = allLots
        .filter((l) => l.status === "sold" || l.status === "kept")
        .map((l) => ({
          id: l.id,
          teamId: (l.status === "kept" ? l.kept_team_id : l.sold_team_id) ?? "",
          name: (l.players as { name: string } | null)?.name ?? "Unknown",
          position: l.position,
          kept: l.status === "kept",
          priceTenths: l.sold_price_tenths,
          keepRank: l.keep_rank,
        }));
      const clubIds = new Set(state.map((c) => c.team_id));
      // Paged: PostgREST caps a response at max_rows (1000), and a silent cut would hide players.
      const rosterRows: { id: string; name: string; team_id: string | null; status: string }[] = [];
      let rosterError: unknown = null;
      if (state.length > 0) {
        for (let from = 0; ; from += 1000) {
          const { data, error } = await supabase
            .from("players")
            .select("id, name, team_id, status")
            .in("team_id", [...clubIds])
            .order("id")
            .range(from, from + 999);
          if (error) {
            rosterError = error;
            break;
          }
          rosterRows.push(...data);
          if (data.length < 1000) break;
        }
      }
      const rosterRes = { data: rosterRows, error: rosterError };
      const squadIds = new Set(
        allLots.filter((l) => l.status === "sold" || l.status === "kept").map((l) => l.player_id),
      );
      const releases: ReviewRelease[] = (rosterRes.data)
        .filter((p) => p.team_id && !squadIds.has(p.id))
        .map((p) => ({ teamId: p.team_id as string, name: p.name, retired: p.status === "retired" }))
        .sort((a, b) => a.name.localeCompare(b.name));
      const broken =
        rosterRes.error ||
        stateRes.error || lotsRes.error || teamsRes.error || eventRes.error ||
        !seasonName ||
        state.length === 0 ||
        state.some((c) => !names.has(c.team_id)) ||
        squadLots.some((l) => !clubIds.has(l.teamId));
      if (broken) {
        return (
          <div className="flex flex-col gap-6">
            {header}
            <p role="alert" className="text-body text-destructive">
              The auction review could not be read. Nothing was changed.
            </p>
          </div>
        );
      }
      const payload = eventRes.data?.payload as { players_written?: number; spells_opened?: number; players_released?: number } | null | undefined;
      return (
        <div className="flex flex-col gap-6">
          {header}
          <AuctionReview
            auctionId={auction.id}
            seasonName={seasonName}
            status={auction.status}
            clubs={state
              .map((c) => ({
                teamId: c.team_id,
                name: names.get(c.team_id) ?? "",
                signed: c.signed,
                gk: c.gk,
                startTenths: c.start_tenths,
                spentTenths: c.spent_tenths,
              }))
              .sort((a, b) => a.name.localeCompare(b.name))}
            lots={squadLots}
            releases={releases}
            notSoldCount={allLots.filter((l) => l.status === "unsold" || l.status === "queued").length}
            neverCameUp={allLots.filter((l) => l.status === "queued").length}
            confirmedCounts={
              payload && typeof payload.players_written === "number"
                ? { players: payload.players_written, spells: payload.spells_opened ?? 0,
                    released: typeof payload.players_released === "number" ? payload.players_released : null,
                  }
                : null
            }
          />
        </div>
      );
    }
  }

  const [{ data: teams }, { data: clubs }, { data: lots }, { data: categories }, shortlisted] = await Promise.all([
    supabase.from("teams").select("id, name, manager_id").eq("status", "active").order("name"),
    supabase.from("auction_clubs").select("team_id").eq("auction_id", auction.id),
    supabase
      .from("auction_lots")
      .select("id, player_id, position, order_no, status, kept_team_id, keep_rank, category_id, players(name)")
      .eq("auction_id", auction.id)
      .order("order_no"),
    supabase
      .from("auction_categories")
      .select("id, name, sort_no")
      .eq("auction_id", auction.id)
      .order("sort_no"),
    shortlistSummary(supabase, auction.id),
  ]);

  const setupLots: SetupLot[] = (lots ?? []).map((l) => ({
    id: l.id,
    name: (l.players as { name: string } | null)?.name ?? "Unknown",
    position: l.position,
    status: l.status,
    keptTeamId: l.kept_team_id,
    keepRank: l.keep_rank,
    categoryId: l.category_id,
    shortlisted: shortlisted.get(l.player_id) ?? 0,
  }));

  return (
    <div className="flex flex-col gap-6">
      {header}
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-bg-elev" />}>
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
        categories={(categories ?? []).map((c) => ({ id: c.id, name: c.name }))}
      />
      </Suspense>
    </div>
  );
}
