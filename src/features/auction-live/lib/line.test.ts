import { describe, expect, it } from "vitest";
import { lotLine } from "./line";
import type { LotRow, Snapshot } from "./snapshot";

const lot = (status: LotRow["status"], extra: Partial<LotRow> = {}): LotRow => ({
  id: "l", auction_id: "a", player_id: "p", position: "MF", prev_club_name: null, order_no: 1, status,
  kept_team_id: null, keep_rank: null, timer_seconds: null, ends_at: null, top_bid_tenths: null, top_team_id: null,
  sold_team_id: null, sold_price_tenths: null, sale_seq: null, player_name: "P", photo_url: null, ...extra,
});
const snap = (status: Snapshot["auction"]["status"] = "live"): Snapshot => ({
  auction: { id: "a", season_id: "s", status, timer_seconds: 20, step_tenths: 2, gap_seconds: 4,
    current_lot_id: null, next_lot_id: null, next_lot_at: null, paused_remaining_ms: null },
  lots: [], bids: [], categories: [],
  clubs: [{ team_id: "t1", name: "Dhaka", short_name: null, logo_url: null, kept: 0, start_tenths: 1000, spent_tenths: 0,
    signed: 0, gk: 0, open_slots: 24, gk_needed: 2, additional_tenths: 0, max_bid_tenths: 0 }],
});

describe("lotLine", () => {
  it("queued with a forecast: up next, about 1, about N (Bangla digits too)", () => {
    expect(lotLine(snap(), lot("queued"), 0, "en")).toBe("Up next");
    expect(lotLine(snap(), lot("queued"), 1, "en")).toBe("Comes up in about 1 player");
    expect(lotLine(snap(), lot("queued"), 6, "en")).toBe("Comes up in about 6 players");
    expect(lotLine(snap(), lot("queued"), 12, "bn")).toBe("আর প্রায় ১২ জন প্লেয়ারের পর আসবে");
  });
  it("queued without a forecast says nothing", () => {
    expect(lotLine(snap(), lot("queued"), undefined, "en")).toBeNull();
    expect(lotLine(snap("setup"), lot("queued"), undefined, "en")).toBeNull();
  });
  it("queued in a finished auction was not sold, never a forecast", () => {
    expect(lotLine(snap("finished"), lot("queued"), undefined, "en")).toBe("Not sold");
    expect(lotLine(snap("finished"), lot("queued"), 3, "en")).toBe("Not sold");
    expect(lotLine(snap("confirmed"), lot("queued"), undefined, "en")).toBe("Not sold");
  });
  it("sold: to whom and for how much", () => {
    expect(lotLine(snap(), lot("sold", { sold_team_id: "t1", sold_price_tenths: 125 }), undefined, "en")).toBe("Sold to Dhaka for 12.5 CR");
  });
  it("unsold, unless picked to come up again", () => {
    expect(lotLine(snap(), lot("unsold"), undefined, "en")).toBe("Unsold");
    expect(lotLine(snap(), lot("unsold"), 0, "en")).toBe("Up next");
  });
  it("kept and withdrawn", () => {
    expect(lotLine(snap(), lot("kept", { kept_team_id: "t1" }), undefined, "en")).toBe("Kept by Dhaka");
    expect(lotLine(snap(), lot("withdrawn"), undefined, "en")).toBe("Withdrawn");
  });
  it("the player on sale", () => {
    expect(lotLine(snap(), lot("live"), undefined, "en")).toBe("On sale now");
  });
});
