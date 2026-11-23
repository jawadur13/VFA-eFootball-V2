/**
 * The auction recap: every number on /auction/recap, worked out from the
 * auction's own rows (players, clubs, bids). Pure, so it is unit-tested and
 * the page only lays it out. Money is integer tenths of a CR throughout.
 */
import { keepCut, TOTAL, type Position } from "@/features/auction-live/lib/engine";

export const POSITIONS: Position[] = ["GK", "DF", "MF", "FW"];

export type RecapLotInput = {
  id: string;
  playerName: string;
  photoUrl: string | null;
  position: Position;
  status: "queued" | "live" | "sold" | "unsold" | "kept" | "withdrawn";
  soldTeamId: string | null;
  keptTeamId: string | null;
  keepRank: number | null;
  priceTenths: number | null;
  saleSeq: number | null;
  categoryName: string | null;
  categorySort: number | null;
};

export type RecapClubInput = { teamId: string; name: string; slug: string | null; logoUrl: string | null };

/** One bid that still counts (not voided by an undo). */
export type RecapBidInput = { lotId: string; teamId: string };

export type RecapClubRef = { teamId: string; name: string; slug: string | null; logoUrl: string | null };

export type RecapBuy = {
  lotId: string;
  playerName: string;
  photoUrl: string | null;
  position: Position;
  priceTenths: number;
  club: RecapClubRef;
  categoryName: string | null;
  bids: number;
  clubsBidding: number;
};

export type RecapPosition = {
  position: Position;
  sold: number;
  totalTenths: number;
  /** Rounded to a tenth. */
  averageTenths: number;
  top: RecapBuy[];
};

export type RecapClub = RecapClubRef & {
  squad: number;
  bought: number;
  retained: { playerName: string; photoUrl: string | null; position: Position }[];
  spentTenths: number;
  /** 100 CR less the retention cut (6.0 CR for one, 18.0 for two). */
  budgetTenths: number;
  leftTenths: number;
  bids: number;
  byPosition: Record<Position, number>;
  /** Every player bought, dearest first. */
  buys: RecapBuy[];
};

export type RecapCategory = { name: string; sold: number; unsold: number; averageTenths: number; topTenths: number };

export type Recap = {
  totals: {
    pool: number;
    sold: number;
    unsold: number;
    retained: number;
    spentTenths: number;
    averageTenths: number;
    bids: number;
    clubs: number;
    tenPlus: number;
    atOpening: number;
  };
  topBuys: RecapBuy[];
  positions: RecapPosition[];
  biggestWars: RecapBuy[];
  widestRaces: RecapBuy[];
  clubs: RecapClub[];
  categories: RecapCategory[];
  mostActive: RecapClub | null;
};

const byPrice = (a: RecapBuy, b: RecapBuy) => b.priceTenths - a.priceTenths || a.lotId.localeCompare(b.lotId);
const avg = (total: number, n: number) => (n === 0 ? 0 : Math.round(total / n));

export function buildRecap(input: { lots: RecapLotInput[]; clubs: RecapClubInput[]; bids: RecapBidInput[] }): Recap {
  const clubRef = new Map(input.clubs.map((c) => [c.teamId, c]));
  const bidsOnLot = new Map<string, { n: number; teams: Set<string> }>();
  const bidsByTeam = new Map<string, number>();
  for (const b of input.bids) {
    const e = bidsOnLot.get(b.lotId) ?? { n: 0, teams: new Set<string>() };
    e.n += 1;
    e.teams.add(b.teamId);
    bidsOnLot.set(b.lotId, e);
    bidsByTeam.set(b.teamId, (bidsByTeam.get(b.teamId) ?? 0) + 1);
  }

  // Sold players, in sale order so equal prices keep the earlier sale first.
  const sold = input.lots
    .filter((l) => l.status === "sold" && l.soldTeamId && l.priceTenths !== null && clubRef.has(l.soldTeamId))
    .sort((a, b) => (a.saleSeq ?? 0) - (b.saleSeq ?? 0));
  const buys: RecapBuy[] = sold.map((l) => ({
    lotId: l.id,
    playerName: l.playerName,
    photoUrl: l.photoUrl,
    position: l.position,
    priceTenths: l.priceTenths ?? 0,
    club: clubRef.get(l.soldTeamId!)!,
    categoryName: l.categoryName,
    bids: bidsOnLot.get(l.id)?.n ?? 0,
    clubsBidding: bidsOnLot.get(l.id)?.teams.size ?? 0,
  }));
  const ranked = [...buys].sort((a, b) => b.priceTenths - a.priceTenths); // stable: sale order on ties

  const spentTenths = buys.reduce((s, b) => s + b.priceTenths, 0);
  const retainedLots = input.lots.filter((l) => l.status === "kept" && l.keptTeamId && clubRef.has(l.keptTeamId));

  const positions: RecapPosition[] = POSITIONS.map((position) => {
    const mine = ranked.filter((b) => b.position === position);
    const total = mine.reduce((s, b) => s + b.priceTenths, 0);
    return { position, sold: mine.length, totalTenths: total, averageTenths: avg(total, mine.length), top: mine.slice(0, 3) };
  });

  const clubs: RecapClub[] = input.clubs
    .map((c) => {
      const mine = ranked.filter((b) => b.club.teamId === c.teamId);
      const kept = retainedLots
        .filter((l) => l.keptTeamId === c.teamId)
        .sort((a, b) => (a.keepRank ?? 0) - (b.keepRank ?? 0));
      const spent = mine.reduce((s, b) => s + b.priceTenths, 0);
      const budget = TOTAL - keepCut(kept.length);
      const byPosition = { GK: 0, DF: 0, MF: 0, FW: 0 } as Record<Position, number>;
      for (const b of mine) byPosition[b.position] += 1;
      for (const k of kept) byPosition[k.position] += 1;
      return {
        ...c,
        squad: mine.length + kept.length,
        bought: mine.length,
        retained: kept.map((k) => ({ playerName: k.playerName, photoUrl: k.photoUrl, position: k.position })),
        spentTenths: spent,
        budgetTenths: budget,
        leftTenths: budget - spent,
        bids: bidsByTeam.get(c.teamId) ?? 0,
        byPosition,
        buys: mine,
      };
    })
    // A club that ended with no players took no part (Season 09: one withdrew).
    .filter((c) => c.squad > 0)
    .sort((a, b) => b.spentTenths - a.spentTenths || b.squad - a.squad || a.name.localeCompare(b.name));

  const cats = new Map<string, { sort: number; sold: number; unsold: number; total: number; top: number }>();
  for (const l of input.lots) {
    if (!l.categoryName || (l.status !== "sold" && l.status !== "unsold")) continue;
    const e = cats.get(l.categoryName) ?? { sort: l.categorySort ?? 0, sold: 0, unsold: 0, total: 0, top: 0 };
    if (l.status === "sold") {
      e.sold += 1;
      e.total += l.priceTenths ?? 0;
      e.top = Math.max(e.top, l.priceTenths ?? 0);
    } else e.unsold += 1;
    cats.set(l.categoryName, e);
  }
  const categories = [...cats.entries()]
    .sort((a, b) => a[1].sort - b[1].sort)
    .map(([name, e]) => ({ name, sold: e.sold, unsold: e.unsold, averageTenths: avg(e.total, e.sold), topTenths: e.top }));

  const mostActive = clubs.reduce<RecapClub | null>((best, c) => (!best || c.bids > best.bids ? c : best), null);

  return {
    totals: {
      pool: input.lots.length,
      sold: buys.length,
      unsold: input.lots.filter((l) => l.status === "unsold").length,
      retained: retainedLots.length,
      spentTenths,
      averageTenths: avg(spentTenths, buys.length),
      bids: input.bids.length,
      clubs: clubs.length,
      tenPlus: buys.filter((b) => b.priceTenths >= 100).length,
      atOpening: buys.filter((b) => b.priceTenths === 10).length,
    },
    topBuys: ranked.slice(0, 10),
    positions,
    biggestWars: [...buys].sort((a, b) => b.bids - a.bids || byPrice(a, b)).slice(0, 5),
    widestRaces: [...buys].sort((a, b) => b.clubsBidding - a.clubsBidding || byPrice(a, b)).slice(0, 3),
    clubs,
    categories,
    mostActive: mostActive && mostActive.bids > 0 ? mostActive : null,
  };
}

/** "30.8" from 308 tenths. */
export const cr = (tenths: number) => (tenths / 10).toFixed(1);
