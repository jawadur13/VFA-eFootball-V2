import "server-only";

import { must, mustMaybe } from "@/server/public/must";

import { cacheLife, cacheTag } from "next/cache";
import { TAG } from "@/server/cache";
import { publicClient } from "@/server/db";
import { buildRecap, type Recap, type RecapLotInput } from "@/features/auction-recap/recap";
import type { Position } from "@/features/auction-live/lib/engine";

export type AuctionRecap = {
  seasonName: string;
  /** Not "confirmed" yet: the squads can still change in the review. */
  status: "live" | "paused" | "finished" | "confirmed";
  recap: Recap;
};

const PAGE = 1000; // PostgREST's default row cap

/**
 * The latest auction that has started, summed up for /auction/recap. Null
 * before any auction has started. Read-only, from the auction tables anyone
 * may read; the numbers themselves come from `buildRecap`.
 */
export async function getAuctionRecap(): Promise<AuctionRecap | null> {
  "use cache";
  cacheLife("days");
  cacheTag(TAG.auction);
  const sb = publicClient();

  const auction = mustMaybe(
    await sb
      .from("auctions")
      .select("id, status, seasons(name)")
      .in("status", ["live", "paused", "finished", "confirmed"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  );
  if (!auction) return null;
  const id = auction.id;

  const [clubs, categories] = await Promise.all([
    sb.from("auction_clubs").select("team_id, teams(name, slug, logo_url)").eq("auction_id", id),
    sb.from("auction_categories").select("id, name, sort_no").eq("auction_id", id),
  ]);

  // Lots and bids page past the row cap (Season 09: 506 players, ~2,000 bids).
  const lots: {
    id: string; position: string; status: string; sold_team_id: string | null; kept_team_id: string | null;
    keep_rank: number | null; sold_price_tenths: number | null; sale_seq: number | null; category_id: string | null;
    players: { name: string; photo_url: string | null } | null;
  }[] = [];
  for (let from = 0; ; from += PAGE) {
    const rows = must(
      await sb
        .from("auction_lots")
        .select("id, position, status, sold_team_id, kept_team_id, keep_rank, sold_price_tenths, sale_seq, category_id, players(name, photo_url)")
        .eq("auction_id", id)
        .order("order_no")
        .range(from, from + PAGE - 1),
    );
    lots.push(...(rows as typeof lots));
    if (rows.length < PAGE) break;
  }
  const bids: { lot_id: string; team_id: string }[] = [];
  for (let from = 0; ; from += PAGE) {
    const rows = must(
      await sb
        .from("auction_bids")
        .select("lot_id, team_id")
        .eq("auction_id", id)
        .eq("void", false)
        .order("id")
        .range(from, from + PAGE - 1),
    );
    bids.push(...rows);
    if (rows.length < PAGE) break;
  }

  const cats = new Map(must(categories).map((c) => [c.id, c]));
  const recap = buildRecap({
    lots: lots.map((l): RecapLotInput => ({
      id: l.id,
      playerName: l.players?.name ?? "Player",
      photoUrl: l.players?.photo_url ?? null,
      position: l.position as Position,
      status: l.status as RecapLotInput["status"],
      soldTeamId: l.sold_team_id,
      keptTeamId: l.kept_team_id,
      keepRank: l.keep_rank,
      priceTenths: l.sold_price_tenths,
      saleSeq: l.sale_seq,
      categoryName: l.category_id ? (cats.get(l.category_id)?.name ?? null) : null,
      categorySort: l.category_id ? (cats.get(l.category_id)?.sort_no ?? null) : null,
    })),
    clubs: must(clubs).map((c) => {
      const t = c.teams as { name: string; slug: string | null; logo_url: string | null } | null;
      return { teamId: c.team_id, name: t?.name ?? "Club", slug: t?.slug ?? null, logoUrl: t?.logo_url ?? null };
    }),
    bids: bids.map((b) => ({ lotId: b.lot_id, teamId: b.team_id })),
  });

  return {
    seasonName: (auction.seasons as { name: string } | null)?.name ?? "Season",
    status: auction.status as AuctionRecap["status"],
    recap,
  };
}
