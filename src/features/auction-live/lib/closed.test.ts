import { describe, expect, it } from "vitest";
import { lastClosedLot } from "./closed";
import type { LotRow, Snapshot } from "./snapshot";

const lot = (id: string, o: Partial<LotRow>): LotRow => ({
  id, auction_id: "a", player_id: id, position: "MF", prev_club_name: null, order_no: 1, status: "sold",
  kept_team_id: null, keep_rank: null, timer_seconds: null, ends_at: null, top_bid_tenths: null, top_team_id: null,
  sold_team_id: null, sold_price_tenths: null, sale_seq: null, ...o,
});
const snap = (lots: LotRow[]) => ({ lots } as unknown as Snapshot);

describe("lastClosedLot", () => {
  it("sold A then unsold B (later ends_at) is B", () => {
    const A = lot("A", { status: "sold", sale_seq: 1, ends_at: "2026-01-01T10:00:00Z" });
    const B = lot("B", { status: "unsold", ends_at: "2026-01-01T10:05:00Z", order_no: 2 });
    expect(lastClosedLot(snap([A, B]))?.id).toBe("B");
  });
  it("only unsold lots: latest ends_at", () => {
    const A = lot("A", { status: "unsold", ends_at: "2026-01-01T10:00:00Z" });
    const B = lot("B", { status: "unsold", ends_at: "2026-01-01T10:09:00Z", order_no: 2 });
    const C = lot("C", { status: "unsold", ends_at: "2026-01-01T10:03:00Z", order_no: 3 });
    expect(lastClosedLot(snap([A, B, C]))?.id).toBe("B");
  });
  it("sold after unsold is the sold one", () => {
    const A = lot("A", { status: "unsold", ends_at: "2026-01-01T10:00:00Z" });
    const B = lot("B", { status: "sold", sale_seq: 1, ends_at: "2026-01-01T10:05:00Z", order_no: 2 });
    expect(lastClosedLot(snap([A, B]))?.id).toBe("B");
  });
  it("ignores open lots and returns null when none closed", () => {
    expect(lastClosedLot(snap([lot("A", { status: "live" })]))).toBeNull();
  });
});
