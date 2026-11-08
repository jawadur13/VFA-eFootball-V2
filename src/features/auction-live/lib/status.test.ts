import { describe, expect, it } from "vitest";
import { leadStatus } from "./status";
import type { Snapshot } from "./snapshot";

const snap = (top: string | null, bids: { team_id: string }[] = []): Snapshot => ({
  auction: { id: "a", season_id: "s", status: "live", timer_seconds: 20, step_tenths: 2, gap_seconds: 4,
    current_lot_id: "l1", next_lot_id: null, next_lot_at: null, paused_remaining_ms: null },
  lots: [{ id: "l1", auction_id: "a", player_id: "p", position: "MF", prev_club_name: null, order_no: 1, status: "live",
    kept_team_id: null, keep_rank: null, timer_seconds: 20, ends_at: null, top_bid_tenths: top ? 25 : null, top_team_id: top,
    sold_team_id: null, sold_price_tenths: null, sale_seq: null }],
  clubs: [], categories: [],
  bids: bids.map((b, i) => ({ id: `b${i}`, lot_id: "l1", team_id: b.team_id, amount_tenths: 10 + i, placed_at: "x", on_behalf: false, void: false })),
});

describe("leadStatus", () => {
  it("leading when this club holds the top bid", () =>
    expect(leadStatus(snap("me"), "me")).toEqual({ kind: "leading", amount: 25 }));
  it("outbid when this club bid and someone else leads", () =>
    expect(leadStatus(snap("them", [{ team_id: "me" }, { team_id: "them" }]), "me")).toEqual({ kind: "outbid", amount: 25, byTeamId: "them" }));
  it("none when this club has not bid", () =>
    expect(leadStatus(snap("them", [{ team_id: "them" }]), "me")).toEqual({ kind: "none" }));
  it("none with no live player", () => {
    const s = snap(null); s.auction.current_lot_id = null;
    expect(leadStatus(s, "me")).toEqual({ kind: "none" });
  });
});