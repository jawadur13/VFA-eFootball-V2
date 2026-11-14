import { describe, expect, it } from "vitest";
import { salesFeed, salesStats, squadSummary } from "./squads";
import type { LotRow, Snapshot } from "./snapshot";

const lot = (id: string, status: LotRow["status"], extra: Partial<LotRow> = {}): LotRow => ({
  id, auction_id: "a", player_id: `p-${id}`, position: "MF", prev_club_name: null, order_no: 1, status,
  kept_team_id: null, keep_rank: null, timer_seconds: null, ends_at: null, top_bid_tenths: null, top_team_id: null,
  sold_team_id: null, sold_price_tenths: null, sale_seq: null, player_name: id, photo_url: null, ...extra,
});
const snap = (lots: LotRow[]): Snapshot => ({
  auction: { id: "a", season_id: "s", status: "live", timer_seconds: 20, step_tenths: 2, gap_seconds: 4,
    current_lot_id: null, next_lot_id: null, next_lot_at: null, paused_remaining_ms: null },
  lots, clubs: [], bids: [], categories: [],
});

const lots = [
  lot("k", "kept", { kept_team_id: "t1", keep_rank: 1, position: "GK" }),
  lot("a", "sold", { sold_team_id: "t1", sold_price_tenths: 120, sale_seq: 1, position: "FW" }),
  lot("b", "sold", { sold_team_id: "t2", sold_price_tenths: 300, sale_seq: 2 }),
  lot("c", "sold", { sold_team_id: "t1", sold_price_tenths: 300, sale_seq: 3, position: "DF" }),
  lot("u", "unsold"),
  lot("q", "queued"),
];

describe("squadSummary", () => {
  it("counts a club's kept and bought players by position, and what it spent", () => {
    const s = squadSummary(snap(lots), "t1");
    expect(s.players.map((l) => l.id)).toEqual(["k", "a", "c"]);
    expect(s.byPosition).toEqual({ GK: 1, DF: 1, MF: 0, FW: 1 });
    expect(s).toMatchObject({ kept: 1, bought: 2, spentTenths: 420 });
  });
  it("is empty for a club with no players", () => {
    expect(squadSummary(snap(lots), "t9")).toMatchObject({ kept: 0, bought: 0, spentTenths: 0, players: [] });
  });
});

describe("sales", () => {
  it("lists sales latest first", () => expect(salesFeed(snap(lots)).map((l) => l.id)).toEqual(["c", "b", "a"]));
  it("adds up sold, unsold, spent, and keeps the first sale at the top price", () => {
    const st = salesStats(snap(lots));
    expect(st).toMatchObject({ sold: 3, unsold: 1, spentTenths: 720 });
    expect(st.top?.id).toBe("b");
  });
  it("has no top price before any sale", () => expect(salesStats(snap([lot("q", "queued")])).top).toBeNull());
});
