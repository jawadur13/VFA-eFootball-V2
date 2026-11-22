import type { Position } from "./engine";

export type AuctionStatus = "setup" | "live" | "paused" | "finished" | "confirmed";
export type LotStatus = "queued" | "live" | "sold" | "unsold" | "kept" | "withdrawn";

export type AuctionRow = {
  id: string; season_id: string; status: AuctionStatus; timer_seconds: number; step_tenths: number;
  gap_seconds: number; current_lot_id: string | null; next_lot_id: string | null;
  next_lot_at: string | null; paused_remaining_ms: number | null;
  /** The fixed order's position (0051 auction__advance); read for "comes up in about N" only. */
  serial_cursor?: number;
  /** Sales with sale_seq at or below this are final (0052); the undo dialog offers only the ones above. */
  undo_floor?: number;
};
export type LotRow = {
  id: string; auction_id: string; player_id: string; position: Position; prev_club_name: string | null;
  order_no: number; status: LotStatus; kept_team_id: string | null; keep_rank: number | null;
  timer_seconds: number | null; ends_at: string | null; top_bid_tenths: number | null; top_team_id: string | null;
  sold_team_id: string | null; sold_price_tenths: number | null; sale_seq: number | null;
  category_id?: string | null;
  /** Late bids in a row on this player (0055); the clock goes back to T on the 5th. */
  late_bids?: number;
  /** Joined from players on load; Realtime payloads do not carry it. */
  player_name?: string; photo_url?: string | null;
};
export type ClubRow = {
  team_id: string; name: string; short_name: string | null; logo_url: string | null;
  kept: number; start_tenths: number; spent_tenths: number; signed: number; gk: number;
  open_slots: number; gk_needed: number; additional_tenths: number; max_bid_tenths: number;
};
export type BidRow = {
  id: string; lot_id: string; team_id: string; amount_tenths: number; placed_at: string; on_behalf: boolean; void: boolean;
};
export type CategoryRow = { id: string; auction_id: string; name: string; sort_no: number };
export type Snapshot = { auction: AuctionRow; lots: LotRow[]; clubs: ClubRow[]; bids: BidRow[]; categories: CategoryRow[] };

export type Change =
  | { table: "auctions"; eventType: "UPDATE" | "INSERT"; new: Partial<AuctionRow> }
  | { table: "auction_lots"; eventType: "UPDATE" | "INSERT"; new: Partial<LotRow> & { id: string } }
  | { table: "auction_bids"; eventType: "UPDATE" | "INSERT"; new: BidRow }
  | { table: "auction_categories"; eventType: "UPDATE" | "INSERT"; new: CategoryRow }
  | { table: "auction_lots" | "auction_bids" | "auction_categories"; eventType: "DELETE"; old: { id: string } };

export function applyChange(s: Snapshot, c: Change): { next: Snapshot; refreshClubs: boolean } {
  if (c.eventType === "DELETE") {
    if (c.table === "auction_categories") {
      // Its players fall back to no category (ON DELETE SET NULL arrives as lot updates too).
      const lots = s.lots.map((l) => (l.category_id === c.old.id ? { ...l, category_id: null } : l));
      return { next: { ...s, lots, categories: s.categories.filter((k) => k.id !== c.old.id) }, refreshClubs: false };
    }
    if (c.table === "auction_lots") {
      return { next: { ...s, lots: s.lots.filter((l) => l.id !== c.old.id) }, refreshClubs: true };
    }
    return { next: { ...s, bids: s.bids.filter((b) => b.id !== c.old.id) }, refreshClubs: false };
  }
  switch (c.table) {
    case "auctions":
      return { next: { ...s, auction: { ...s.auction, ...c.new } }, refreshClubs: false };
    case "auction_lots": {
      const old = s.lots.find((l) => l.id === c.new.id);
      const incoming = Object.fromEntries(Object.entries(c.new).filter(([, v]) => v !== undefined)) as Partial<LotRow>;
      const merged = { ...(old ?? {}), ...incoming } as LotRow;
      const lots = old ? s.lots.map((l) => (l.id === merged.id ? merged : l)) : [...s.lots, merged];
      return { next: { ...s, lots }, refreshClubs: !old || old.status !== merged.status };
    }
    case "auction_categories": {
      const rest = s.categories.filter((k) => k.id !== c.new.id);
      const categories = [...rest, c.new].sort((a, b) => a.sort_no - b.sort_no);
      return { next: { ...s, categories }, refreshClubs: false };
    }
    case "auction_bids": {
      const rest = s.bids.filter((b) => b.id !== c.new.id);
      const bids = c.new.void ? rest : [c.new, ...rest].slice(0, 50);
      return { next: { ...s, bids }, refreshClubs: false };
    }
  }
}

export const currentLot = (s: Snapshot) => s.lots.find((l) => l.id === s.auction.current_lot_id) ?? null;

/** Milliseconds left on the current player, by server time; frozen while paused. */
export function remainingMs(s: Snapshot, serverNowMs: number): number | null {
  const lot = currentLot(s);
  if (!lot || lot.status !== "live") return null;
  if (s.auction.status === "paused") return s.auction.paused_remaining_ms ?? 0;
  if (!lot.ends_at) return null;
  return Math.max(0, Date.parse(lot.ends_at) - serverNowMs);
}
