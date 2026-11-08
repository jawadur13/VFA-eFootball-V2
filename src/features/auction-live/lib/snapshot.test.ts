import { describe, expect, it } from "vitest";
import { applyChange, currentLot, remainingMs, type Snapshot } from "./snapshot";

const base: Snapshot = {
  auction: { id: "a", status: "live", timer_seconds: 20, step_tenths: 2, gap_seconds: 4, current_lot_id: "l1",
    next_lot_id: null, next_lot_at: null, paused_remaining_ms: null, season_id: "s" },
  lots: [{ id: "l1", auction_id: "a", player_id: "p1", position: "MF", prev_club_name: null, order_no: 1, status: "live",
    kept_team_id: null, keep_rank: null, timer_seconds: 20, ends_at: "2026-11-09T10:00:20.000Z", top_bid_tenths: null,
    top_team_id: null, sold_team_id: null, sold_price_tenths: null, sale_seq: null, player_name: "A", photo_url: null }],
  clubs: [], bids: [], categories: [],
};

describe("applyChange: categories", () => {
  const cat = (id: string, sort_no: number, name = id) => ({ id, auction_id: "a", name, sort_no });
  it("adds, renames and keeps categories in sort order", () => {
    let s = applyChange(base, { table: "auction_categories", eventType: "INSERT", new: cat("b", 2) }).next;
    s = applyChange(s, { table: "auction_categories", eventType: "INSERT", new: cat("a", 1) }).next;
    expect(s.categories.map((c) => c.id)).toEqual(["a", "b"]);
    s = applyChange(s, { table: "auction_categories", eventType: "UPDATE", new: cat("b", 0, "Marquee") }).next;
    expect(s.categories.map((c) => c.name)).toEqual(["Marquee", "a"]);
  });
  it("on delete, drops the category and uncategorises its players", () => {
    const withCat = { ...base, categories: [cat("c", 1)], lots: [{ ...base.lots[0], category_id: "c" }] };
    const { next, refreshClubs } = applyChange(withCat, { table: "auction_categories", eventType: "DELETE", old: { id: "c" } });
    expect(next.categories).toHaveLength(0);
    expect(next.lots[0].category_id).toBeNull();
    expect(refreshClubs).toBe(false);
  });
});

describe("applyChange", () => {
  it("merges a lot update and keeps the joined player name", () => {
    const { next, refreshClubs } = applyChange(base, { table: "auction_lots", eventType: "UPDATE",
      new: { ...base.lots[0], top_bid_tenths: 12, player_name: undefined } });
    expect(next.lots[0].top_bid_tenths).toBe(12);
    expect(next.lots[0].player_name).toBe("A");
    expect(refreshClubs).toBe(false);
  });
  it("asks for a club refresh when a lot's status changes", () => {
    const { refreshClubs } = applyChange(base, { table: "auction_lots", eventType: "UPDATE", new: { ...base.lots[0], status: "sold" } });
    expect(refreshClubs).toBe(true);
  });
  it("prepends a bid, and drops it when voided", () => {
    const bid = { id: "b1", lot_id: "l1", team_id: "t", amount_tenths: 10, placed_at: "x", on_behalf: false, void: false };
    const one = applyChange(base, { table: "auction_bids", eventType: "INSERT", new: bid }).next;
    expect(one.bids).toHaveLength(1);
    const gone = applyChange(one, { table: "auction_bids", eventType: "UPDATE", new: { ...bid, void: true } }).next;
    expect(gone.bids).toHaveLength(0);
  });
});

describe("applyChange DELETE", () => {
  it("removes a deleted lot and asks for a club refresh", () => {
    const { next, refreshClubs } = applyChange(base, { table: "auction_lots", eventType: "DELETE", old: { id: "l1" } });
    expect(next.lots).toHaveLength(0);
    expect(refreshClubs).toBe(true);
  });
  it("removes a deleted bid", () => {
    const bid = { id: "b1", lot_id: "l1", team_id: "t", amount_tenths: 10, placed_at: "x", on_behalf: false, void: false };
    const one = applyChange(base, { table: "auction_bids", eventType: "INSERT", new: bid }).next;
    const { next, refreshClubs } = applyChange(one, { table: "auction_bids", eventType: "DELETE", old: { id: "b1" } });
    expect(next.bids).toHaveLength(0);
    expect(refreshClubs).toBe(false);
  });
});

describe("remainingMs", () => {
  it("counts down from ends_at by server time", () => {
    expect(remainingMs(base, Date.parse("2026-11-09T10:00:10.000Z"))).toBe(10_000);
  });
  it("is frozen while paused", () => {
    const paused = { ...base, auction: { ...base.auction, status: "paused" as const, paused_remaining_ms: 7000 } };
    expect(remainingMs(paused, 0)).toBe(7000);
  });
  it("finds the current lot", () => expect(currentLot(base)?.id).toBe("l1"));
});
