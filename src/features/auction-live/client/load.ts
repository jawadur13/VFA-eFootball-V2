"use client";
import { browserClient } from "@/lib/supabase-browser";
import type { BidRow, CategoryRow, ClubRow, LotRow, Snapshot } from "../lib/snapshot";

/**
 * The auction worth showing: the newest one not yet confirmed. One still in
 * setup is shown too, as a "starting soon" page that goes live on Start.
 */
export async function findOpenAuction(): Promise<string | null> {
  const { data, error } = await browserClient()
    .from("auctions").select("id").in("status", ["setup", "live", "paused", "finished"])
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw new Error("Could not look up the auction.");
  return data?.id ?? null;
}

type TeamJoin = { name: string; short_name: string | null; logo_url: string | null };

/** A to-one join may arrive as an object or a one-element array; normalise it. */
function oneTeam(v: unknown): TeamJoin {
  const t = Array.isArray(v) ? v[0] : v;
  const o = (t ?? {}) as Partial<TeamJoin>;
  return { name: o.name ?? "", short_name: o.short_name ?? null, logo_url: o.logo_url ?? null };
}

export async function loadClubs(id: string): Promise<ClubRow[]> {
  const sb = browserClient();
  const [{ data: clubs, error: e1 }, { data: state, error: e2 }] = await Promise.all([
    sb.from("auction_clubs").select("team_id, teams(name, short_name, logo_url)").eq("auction_id", id),
    sb.rpc("auction_club_state", { p_auction: id }),
  ]);
  if (e1 || e2) throw new Error("Could not load the clubs.");
  return (clubs ?? []).map((c): ClubRow => {
    const s = (state ?? []).find((r) => r.team_id === c.team_id);
    const t = oneTeam(c.teams);
    return {
      team_id: c.team_id, name: t.name, short_name: t.short_name, logo_url: t.logo_url,
      kept: s?.kept ?? 0, start_tenths: s?.start_tenths ?? 0, spent_tenths: s?.spent_tenths ?? 0,
      signed: s?.signed ?? 0, gk: s?.gk ?? 0, open_slots: s?.open_slots ?? 0, gk_needed: s?.gk_needed ?? 0,
      additional_tenths: s?.additional_tenths ?? 0, max_bid_tenths: s?.max_bid_tenths ?? 0,
    };
  }).sort((a, b) => a.name.localeCompare(b.name));
}

export async function loadSnapshot(id: string): Promise<Snapshot> {
  const sb = browserClient();
  const [a, l, clubs, b, k] = await Promise.all([
    sb.from("auctions").select("*").eq("id", id).single(),
    sb.from("auction_lots").select("*, players(name, photo_url)").eq("auction_id", id).order("order_no"),
    loadClubs(id),
    sb.from("auction_bids").select("*").eq("auction_id", id).eq("void", false)
      .order("placed_at", { ascending: false }).limit(50),
    sb.from("auction_categories").select("*").eq("auction_id", id).order("sort_no"),
  ]);
  if (a.error || !a.data) throw new Error("Auction not found.");
  if (l.error) throw new Error("Could not load the players.");
  if (b.error) throw new Error("Could not load the bids.");
  if (k.error) throw new Error("Could not load the categories.");
  return {
    auction: a.data as Snapshot["auction"],
    lots: (l.data ?? []).map(({ players, ...lot }) => {
      const p = (Array.isArray(players) ? players[0] : players) as { name: string; photo_url: string | null } | null | undefined;
      return { ...(lot as LotRow), player_name: p?.name ?? "", photo_url: p?.photo_url ?? null };
    }),
    clubs,
    bids: (b.data ?? []) as BidRow[],
    categories: (k.data ?? []) as CategoryRow[],
  };
}
