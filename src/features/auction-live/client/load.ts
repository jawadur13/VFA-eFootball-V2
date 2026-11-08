"use client";
import { browserClient } from "@/lib/supabase-browser";
import type { BidRow, ClubRow, LotRow, Snapshot } from "../lib/snapshot";

/** The auction worth showing: the newest one not yet confirmed. */
export async function findOpenAuction(): Promise<string | null> {
  const { data } = await browserClient()
    .from("auctions").select("id").neq("status", "confirmed")
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  return data?.id ?? null;
}

export async function loadClubs(id: string): Promise<ClubRow[]> {
  const sb = browserClient();
  const [{ data: clubs, error: e1 }, { data: state, error: e2 }] = await Promise.all([
    sb.from("auction_clubs").select("team_id, teams(name, short_name, logo_url)").eq("auction_id", id),
    sb.rpc("auction_club_state", { p_auction: id }),
  ]);
  if (e1 || e2) throw new Error("Could not load the clubs.");
  return (clubs ?? []).map((c) => {
    const s = (state ?? []).find((r) => r.team_id === c.team_id)!;
    const t = c.teams as unknown as { name: string; short_name: string | null; logo_url: string | null };
    return { ...s, team_id: c.team_id, name: t.name, short_name: t.short_name, logo_url: t.logo_url } as ClubRow;
  }).sort((a, b) => a.name.localeCompare(b.name));
}

export async function loadSnapshot(id: string): Promise<Snapshot> {
  const sb = browserClient();
  const [{ data: auction }, { data: lots }, clubs, { data: bids }] = await Promise.all([
    sb.from("auctions").select("*").eq("id", id).single(),
    sb.from("auction_lots").select("*, players(name, photo_url)").eq("auction_id", id).order("order_no"),
    loadClubs(id),
    sb.from("auction_bids").select("*").eq("auction_id", id).eq("void", false)
      .order("placed_at", { ascending: false }).limit(50),
  ]);
  if (!auction) throw new Error("Auction not found.");
  return {
    auction: auction as Snapshot["auction"],
    lots: (lots ?? []).map(({ players, ...l }) => ({
      ...(l as LotRow),
      player_name: (players as { name: string } | null)?.name ?? "",
      photo_url: (players as { photo_url: string | null } | null)?.photo_url ?? null,
    })),
    clubs,
    bids: (bids ?? []) as BidRow[],
  };
}
