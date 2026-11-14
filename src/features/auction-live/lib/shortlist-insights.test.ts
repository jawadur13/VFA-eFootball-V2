import { describe, expect, it } from "vitest";
import {
  goalkeeperGap, inShortlistFilter, nearestStarred, positionCoverage, shortlistTally, starredOnSale,
} from "./shortlist-insights";
import type { LotRow, Snapshot } from "./snapshot";

const lot = (id: string, order_no: number, status: LotRow["status"] = "queued", extra: Partial<LotRow> = {}): LotRow => ({
  id, auction_id: "a", player_id: `p-${id}`, position: "MF", prev_club_name: null, order_no, status,
  kept_team_id: null, keep_rank: null, timer_seconds: null, ends_at: null, top_bid_tenths: null, top_team_id: null,
  sold_team_id: null, sold_price_tenths: null, sale_seq: null, player_name: id, photo_url: null, ...extra,
});
const snap = (lots: LotRow[], auction: Partial<Snapshot["auction"]> = {}): Snapshot => ({
  auction: { id: "a", season_id: "s", status: "live", timer_seconds: 20, step_tenths: 2, gap_seconds: 4,
    current_lot_id: null, next_lot_id: null, next_lot_at: null, paused_remaining_ms: null, ...auction },
  lots, clubs: [], bids: [], categories: [],
});

describe("nearestStarred", () => {
  const lots = [lot("a", 1, "sold"), lot("b", 2, "live"), lot("c", 3), lot("d", 4), lot("e", 5)];
  const s = snap(lots, { current_lot_id: "b", serial_cursor: 2 });
  it("finds the starred player who comes up first, counting the one on sale", () => {
    expect(nearestStarred(s, ["p-e", "p-d"])).toMatchObject({ lot: { id: "d" }, ahead: 2, next: false });
    expect(nearestStarred(s, ["p-c"])).toMatchObject({ lot: { id: "c" }, ahead: 1, next: true });
  });
  it("skips the one on sale and the decided ones", () => {
    expect(nearestStarred(s, ["p-a", "p-b"])).toBeNull();
  });
  it("is null when the auction is not running", () => {
    expect(nearestStarred({ ...s, auction: { ...s.auction, status: "setup" } }, ["p-c"])).toBeNull();
    expect(nearestStarred({ ...s, auction: { ...s.auction, status: "finished" } }, ["p-c"])).toBeNull();
  });
});

describe("starredOnSale", () => {
  const s = snap([lot("a", 1, "live"), lot("b", 2)], { current_lot_id: "a" });
  it("is the starred player on sale", () => {
    expect(starredOnSale(s, ["p-a"])?.id).toBe("a");
    expect(starredOnSale(s, ["p-b"])).toBeNull();
  });
});

describe("shortlistTally", () => {
  const lots = [
    lot("a", 1, "sold", { sold_team_id: "me" }), lot("b", 2, "sold", { sold_team_id: "them" }),
    lot("c", 3, "unsold"), lot("d", 4, "live"), lot("e", 5), lot("f", 6, "kept"), lot("g", 7, "withdrawn"), lot("h", 8),
  ];
  const all = lots.filter((l) => l.id !== "h").map((l) => l.player_id);
  it("counts each outcome, and the ones bought by my club", () => {
    expect(shortlistTally(snap(lots), all, "me")).toEqual(
      { total: 7, toCome: 1, onSale: 1, sold: 2, toMe: 1, unsold: 1, kept: 1, withdrawn: 1 });
  });
  it("counts none as mine without a club", () => {
    expect(shortlistTally(snap(lots), all).toMe).toBe(0);
  });
  it("counts a player still queued at the end as not sold", () => {
    const t = shortlistTally(snap(lots, { status: "finished" }), ["p-e", "p-c"]);
    expect(t).toMatchObject({ toCome: 0, unsold: 2 });
  });
});

describe("inShortlistFilter", () => {
  const s = snap([]);
  it("puts the one on sale under To come", () => {
    expect(inShortlistFilter(s, lot("a", 1, "live"), "toCome")).toBe(true);
    expect(inShortlistFilter(s, lot("a", 1, "sold"), "toCome")).toBe(false);
    expect(inShortlistFilter(s, lot("a", 1, "kept"), null)).toBe(true);
  });
  it("moves a player still queued at the end to Not sold", () => {
    const over = snap([], { status: "confirmed" });
    expect(inShortlistFilter(over, lot("a", 1), "toCome")).toBe(false);
    expect(inShortlistFilter(over, lot("a", 1), "unsold")).toBe(true);
  });
});

describe("positionCoverage and goalkeeperGap", () => {
  const lots = [
    lot("a", 1, "queued", { position: "GK" }), lot("b", 2, "sold", { position: "GK" }),
    lot("c", 3, "unsold", { position: "FW" }), lot("d", 4, "live", { position: "DF" }), lot("e", 5, "kept", { position: "GK" }),
  ];
  const ids = lots.map((l) => l.player_id);
  it("counts only the players still to be bought", () => {
    expect(positionCoverage(snap(lots), ids)).toEqual({ GK: 1, DF: 1, MF: 0, FW: 1 });
  });
  it("is the goalkeepers needed beyond those on the shortlist", () => {
    expect(goalkeeperGap(snap(lots), ids, null)).toBe(1);
    expect(goalkeeperGap(snap(lots), ids, 1)).toBe(0);
    expect(goalkeeperGap(snap(lots), ids, 3)).toBe(2);
  });
  it("says nothing for a short list or a finished auction", () => {
    expect(goalkeeperGap(snap(lots), ["p-c", "p-d"], null)).toBe(0);
    expect(goalkeeperGap(snap(lots, { status: "finished" }), ids, null)).toBe(0);
  });
});
