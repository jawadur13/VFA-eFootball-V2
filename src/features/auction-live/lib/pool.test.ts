import { describe, expect, it } from "vitest";
import { aheadOf, inStatus, matchesPlayer, mineFirst, nextUp, queueOrder, shortlistLots, squadOf } from "./pool";
import type { LotRow, Snapshot } from "./snapshot";

describe("matchesPlayer", () => {
  it("ignores accents and case", () => {
    expect(matchesPlayer("Agüero", "aguero")).toBe(true);
    expect(matchesPlayer("Sergio Agüero", "AGÜERO")).toBe(true);
    expect(matchesPlayer("Erling Haaland", "haaland")).toBe(true);
  });
  it("does not forgive a missing letter", () => {
    expect(matchesPlayer("Erling Haaland", "haland")).toBe(false);
  });
  it("matches every word anywhere in the name", () => {
    expect(matchesPlayer("Erling Haaland", "haaland erl")).toBe(true);
    expect(matchesPlayer("Erling Haaland", "haaland messi")).toBe(false);
  });
  it("treats an empty or blank search as a match", () => {
    expect(matchesPlayer("Anyone", "")).toBe(true);
    expect(matchesPlayer("Anyone", "   ")).toBe(true);
  });
  it("copes with a missing name", () => {
    expect(matchesPlayer(undefined, "a")).toBe(false);
    expect(matchesPlayer(undefined, "")).toBe(true);
  });
});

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

describe("queueOrder (mirrors auction__advance)", () => {
  it("is order_no order before anything has sold", () => {
    const s = snap([lot("c", 3), lot("a", 1), lot("b", 2)], { status: "setup" });
    expect(queueOrder(s).map((l) => l.id)).toEqual(["a", "b", "c"]);
  });
  it("continues after the cursor, then wraps to the lowest still queued", () => {
    const s = snap([lot("a", 1), lot("b", 2, "sold"), lot("c", 3), lot("d", 4)], { serial_cursor: 2 });
    expect(queueOrder(s).map((l) => l.id)).toEqual(["c", "d", "a"]);
  });
  it("puts the admin's pick first, even an unsold player", () => {
    const s = snap([lot("a", 1, "sold"), lot("b", 2), lot("c", 3), lot("u", 9, "unsold")], { serial_cursor: 1, next_lot_id: "u" });
    expect(queueOrder(s).map((l) => l.id)).toEqual(["u", "b", "c"]);
  });
  it("ignores a pick that is no longer pickable", () => {
    const s = snap([lot("a", 1, "sold"), lot("b", 2)], { serial_cursor: 1, next_lot_id: "a" });
    expect(queueOrder(s).map((l) => l.id)).toEqual(["b"]);
  });
  it("leaves out the player on sale, kept and withdrawn players", () => {
    const s = snap([lot("l", 1, "live"), lot("k", 2, "kept"), lot("w", 3, "withdrawn"), lot("q", 4)], { current_lot_id: "l", serial_cursor: 1 });
    expect(queueOrder(s).map((l) => l.id)).toEqual(["q"]);
  });
});

describe("aheadOf", () => {
  it("counts the player on sale as one ahead", () => {
    const s = snap([lot("l", 1, "live"), lot("q1", 2), lot("q2", 3)], { current_lot_id: "l", serial_cursor: 1 });
    const m = aheadOf(s);
    expect(m.get("q1")).toBe(1);
    expect(m.get("q2")).toBe(2);
    expect(m.has("l")).toBe(false);
  });
  it("is 0 for the next player during the gap between sales", () => {
    const s = snap([lot("s", 1, "sold"), lot("q1", 2), lot("q2", 3)], { serial_cursor: 1 });
    expect(aheadOf(s).get("q1")).toBe(0);
    expect(aheadOf(s).get("q2")).toBe(1);
  });
});

describe("shortlistLots", () => {
  it("keeps only starred players: on sale, then still to come in queue order, then the rest", () => {
    const s = snap([
      lot("sold1", 1, "sold", { sale_seq: 1, ends_at: "2026-11-11T10:00:00Z" }),
      lot("uns", 2, "unsold", { ends_at: "2026-11-11T10:01:00Z" }),
      lot("live", 3, "live"),
      lot("q4", 4), lot("q5", 5), lot("q6", 6),
      lot("kept", 7, "kept"), lot("wd", 8, "withdrawn"),
    ], { current_lot_id: "live", serial_cursor: 3 });
    const ids = ["p-q6", "p-sold1", "p-wd", "p-live", "p-uns", "p-q4", "p-kept", "p-nobody"];
    expect(shortlistLots(s, ids).map((l) => l.id)).toEqual(["live", "q4", "q6", "uns", "sold1", "kept", "wd"]);
  });
  it("is empty with nothing starred", () => {
    expect(shortlistLots(snap([lot("a", 1)]), [])).toEqual([]);
  });
});

describe("nextUp", () => {
  it("is the first few players still to come, in the order they come up", () => {
    const lots = [lot("l", 1, "live"), ...[2, 3, 4, 5, 6, 7, 8].map((n) => lot(`q${n}`, n))];
    const s = snap(lots, { current_lot_id: "l", serial_cursor: 1 });
    expect(nextUp(s).map((l) => l.id)).toEqual(["q2", "q3", "q4", "q5", "q6"]);
    expect(nextUp(s, 3).map((l) => l.id)).toEqual(["q2", "q3", "q4"]);
  });
  it("is empty at the end of the queue", () => {
    expect(nextUp(snap([lot("s", 1, "sold")], { serial_cursor: 1 }))).toEqual([]);
  });
});

describe("inStatus", () => {
  it("All lets everyone through; Sold and Unsold only their own", () => {
    for (const st of ["queued", "live", "sold", "unsold", "kept", "withdrawn"] as const) {
      expect(inStatus(lot("x", 1, st), null)).toBe(true);
      expect(inStatus(lot("x", 1, st), "sold")).toBe(st === "sold");
      expect(inStatus(lot("x", 1, st), "unsold")).toBe(st === "unsold");
    }
  });
});

describe("squadOf", () => {
  it("is the kept players (by keep rank) then the bought ones (in sale order), nobody else's", () => {
    const s = snap([
      lot("b2", 1, "sold", { sold_team_id: "t1", sale_seq: 5, sold_price_tenths: 30 }),
      lot("k2", 2, "kept", { kept_team_id: "t1", keep_rank: 2 }),
      lot("b1", 3, "sold", { sold_team_id: "t1", sale_seq: 2, sold_price_tenths: 120 }),
      lot("k1", 4, "kept", { kept_team_id: "t1", keep_rank: 1 }),
      lot("other", 5, "sold", { sold_team_id: "t2", sale_seq: 3 }),
      lot("q", 6), lot("u", 7, "unsold"),
    ]);
    expect(squadOf(s, "t1").map((l) => l.id)).toEqual(["k1", "k2", "b1", "b2"]);
    expect(squadOf(s, "t3")).toEqual([]);
  });
});

describe("mineFirst", () => {
  const club = (team_id: string) => ({ team_id, name: team_id }) as Snapshot["clubs"][number];
  it("moves the manager's club to the top and keeps the rest in order", () => {
    const clubs = [club("a"), club("b"), club("c")];
    expect(mineFirst(clubs, "c").map((c) => c.team_id)).toEqual(["c", "a", "b"]);
    expect(mineFirst(clubs, undefined)).toBe(clubs);
    expect(mineFirst(clubs, "zzz").map((c) => c.team_id)).toEqual(["a", "b", "c"]);
  });
});
