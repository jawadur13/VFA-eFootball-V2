import { describe, expect, it } from "vitest";
import { buildRecap, cr, type RecapLotInput } from "./recap";

const clubs = [
  { teamId: "a", name: "Alpha FC", slug: "alpha", logoUrl: null },
  { teamId: "b", name: "Beta FC", slug: "beta", logoUrl: null },
  { teamId: "v", name: "Vanished FC", slug: "vanished", logoUrl: null },
];
let seq = 0;
const lot = (p: Partial<RecapLotInput> & Pick<RecapLotInput, "id" | "status">): RecapLotInput => ({
  playerName: p.id.toUpperCase(),
  photoUrl: null,
  position: "MF",
  soldTeamId: null,
  keptTeamId: null,
  keepRank: null,
  priceTenths: null,
  saleSeq: p.status === "sold" ? ++seq : null,
  categoryName: "Category A",
  categorySort: 2,
  ...p,
});

const lots: RecapLotInput[] = [
  lot({ id: "k1", status: "kept", keptTeamId: "a", keepRank: 1, position: "GK", categoryName: null }),
  lot({ id: "k2", status: "kept", keptTeamId: "b", keepRank: 2, position: "FW", categoryName: null }),
  lot({ id: "k3", status: "kept", keptTeamId: "b", keepRank: 1, position: "DF", categoryName: null }),
  lot({ id: "s1", status: "sold", soldTeamId: "a", priceTenths: 308, position: "FW", categoryName: "Marquee", categorySort: 1 }),
  lot({ id: "s2", status: "sold", soldTeamId: "b", priceTenths: 120, position: "FW" }),
  lot({ id: "s3", status: "sold", soldTeamId: "b", priceTenths: 120, position: "DF" }),
  lot({ id: "s4", status: "sold", soldTeamId: "a", priceTenths: 10, position: "GK" }),
  lot({ id: "u1", status: "unsold" }),
  lot({ id: "u2", status: "unsold", categoryName: "Marquee", categorySort: 1 }),
];
const bids = [
  ...Array.from({ length: 5 }, (_, i) => ({ lotId: "s3", teamId: i % 2 ? "a" : "b" })),
  { lotId: "s1", teamId: "a" },
  { lotId: "s1", teamId: "b" },
  { lotId: "s2", teamId: "b" },
];

describe("buildRecap", () => {
  const r = buildRecap({ lots, clubs, bids });

  it("counts the pool, sales, money and bids", () => {
    expect(r.totals).toEqual({
      pool: 9, sold: 4, unsold: 2, retained: 3, spentTenths: 558, averageTenths: 140,
      bids: 8, clubs: 2, tenPlus: 3, atOpening: 1,
    });
  });

  it("ranks the dearest buys, keeping sale order on a tie", () => {
    expect(r.topBuys.map((b) => b.lotId)).toEqual(["s1", "s2", "s3", "s4"]);
    expect(r.topBuys[0].club.name).toBe("Alpha FC");
  });

  it("splits by position with each position's dearest three", () => {
    const fw = r.positions.find((p) => p.position === "FW")!;
    expect(fw).toMatchObject({ sold: 2, totalTenths: 428, averageTenths: 214 });
    expect(fw.top.map((b) => b.lotId)).toEqual(["s1", "s2"]);
    expect(r.positions.find((p) => p.position === "MF")).toMatchObject({ sold: 0, averageTenths: 0, top: [] });
  });

  it("finds the bidding wars by bids, and the widest races by clubs", () => {
    expect(r.biggestWars[0]).toMatchObject({ lotId: "s3", bids: 5, clubsBidding: 2 });
    expect(r.widestRaces.map((b) => b.lotId).slice(0, 2)).toEqual(["s1", "s3"]);
  });

  it("builds each club: squad, retained in keep order, budget after the cut, money left", () => {
    expect(r.clubs.map((c) => c.teamId)).toEqual(["a", "b"]); // a spent 31.8, b 24.0
    const b = r.clubs[1];
    expect(b).toMatchObject({ squad: 4, bought: 2, spentTenths: 240, budgetTenths: 820, leftTenths: 580, bids: 5 });
    expect(b.retained.map((k) => k.playerName)).toEqual(["K3", "K2"]);
    expect(b.byPosition).toEqual({ GK: 0, DF: 2, MF: 0, FW: 2 });
    expect(r.clubs[0].budgetTenths).toBe(940);
  });

  it("leaves out a club that ended with no players", () => {
    expect(r.clubs.some((c) => c.teamId === "v")).toBe(false);
  });

  it("summarises each category in category order", () => {
    expect(r.categories).toEqual([
      { name: "Marquee", sold: 1, unsold: 1, averageTenths: 308, topTenths: 308 },
      { name: "Category A", sold: 3, unsold: 1, averageTenths: 83, topTenths: 120 },
    ]);
  });

  it("names the club with the most bids", () => {
    expect(r.mostActive?.teamId).toBe("b");
  });

  it("formats tenths as CR", () => {
    expect(cr(308)).toBe("30.8");
    expect(cr(10)).toBe("1.0");
  });
});
