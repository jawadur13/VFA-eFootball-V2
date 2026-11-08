/**
 * Season 09 live auction (docs/14-season-09-auction.md, migrations 0049–0052).
 * Money is integer tenths of a CR throughout.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { as, freshDb, makeProfile } from "./harness";

let db: PGlite;
beforeEach(async () => { db = await freshDb(); });
afterEach(async () => { await db?.close(); });

async function one<T>(sql: string, params: unknown[] = []): Promise<T> {
  return (await db.query<T>(sql, params)).rows[0];
}
async function team(name: string): Promise<string> {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  await db.query(
    "insert into teams (name, short_name, slug) values ($1, $2, $3) on conflict do nothing",
    [name, name.slice(0, 4).toUpperCase(), slug],
  );
  return (await one<{ id: string }>("select id from teams where name = $1", [name])).id;
}
async function player(name: string, position: "GK" | "DF" | "MF" | "FW" = "MF"): Promise<string> {
  return (await one<{ id: string }>(
    "insert into players (name, position) values ($1, $2) returning id", [name, position],
  )).id;
}

/** Raw rows, written as the superuser: for testing the state function alone. */
async function rawAuction() {
  const season = (await one<{ id: string }>(
    "insert into seasons (number, name, slug, status) values (90, 'Season 90', 'season-90', 'upcoming') returning id",
  )).id;
  const auction = (await one<{ id: string }>(
    "insert into auctions (season_id) values ($1) returning id", [season],
  )).id;
  const club = await team("Alpha FC");
  await db.query("insert into auction_clubs (auction_id, team_id) values ($1, $2)", [auction, club]);
  return { season, auction, club };
}
let order = 0;
async function lot(auction: string, opts: { position?: "GK" | "DF" | "MF" | "FW"; keptBy?: string; rank?: 1 | 2; soldTo?: string; price?: number }) {
  order += 1;
  const id = await player(`P${order} ${Math.random().toString(36).slice(2, 7)}`, opts.position ?? "MF");
  const status = opts.keptBy ? "kept" : opts.soldTo ? "sold" : "queued";
  await db.query(
    `insert into auction_lots (auction_id, player_id, position, order_no, status, kept_team_id, keep_rank,
                               sold_team_id, sold_price_tenths, sale_seq)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [auction, id, opts.position ?? "MF", order, status, opts.keptBy ?? null, opts.rank ?? null,
     opts.soldTo ?? null, opts.price ?? null, opts.soldTo ? order : null],
  );
}
async function state(auction: string) {
  return one<{ open_slots: number; gk_needed: number; additional_tenths: number; max_bid_tenths: number; start_tenths: number; signed: number }>(
    "select * from auction_club_state($1)", [auction],
  );
}

describe("auction_club_state (§2.1, §2.2)", () => {
  it("starts at 77.0 / 72.0 / 61.0 max bid with 0 / 1 / 2 kept", async () => {
    const a = await rawAuction();
    expect((await state(a.auction)).max_bid_tenths).toBe(770);
    await lot(a.auction, { keptBy: a.club, rank: 1 });
    expect((await state(a.auction)).max_bid_tenths).toBe(720);
    await lot(a.auction, { keptBy: a.club, rank: 2 });
    const s = await state(a.auction);
    expect(s.max_bid_tenths).toBe(610);
    expect(s.start_tenths).toBe(820);
  });

  it("20 + 15 + 10 leaves 34.0 additional and a 35.0 max bid (Scenario C)", async () => {
    const a = await rawAuction();
    for (const price of [200, 150, 100]) await lot(a.auction, { soldTo: a.club, price });
    const s = await state(a.auction);
    expect(s.additional_tenths).toBe(340);
    expect(s.max_bid_tenths).toBe(350);
    expect(s.open_slots).toBe(21);
  });

  it("from 24 players nothing is reserved: max bid = all money left", async () => {
    const a = await rawAuction();
    await lot(a.auction, { soldTo: a.club, price: 10, position: "GK" });
    await lot(a.auction, { soldTo: a.club, price: 10, position: "GK" });
    for (let i = 0; i < 22; i += 1) await lot(a.auction, { soldTo: a.club, price: 10 });
    const s = await state(a.auction);
    expect(s.open_slots).toBe(0);
    expect(s.max_bid_tenths).toBe(1000 - 240);
  });

  it("counts goalkeepers still needed", async () => {
    const a = await rawAuction();
    await lot(a.auction, { keptBy: a.club, rank: 1, position: "GK" });
    expect((await state(a.auction)).gk_needed).toBe(1);
  });
});

describe("auction tables are read-only to clients", () => {
  it("anon can read, nobody can write directly", async () => {
    const a = await rawAuction();
    const rows = await as(db, { role: "anon" }, (d) => d.query("select id from auctions"));
    expect(rows.rows).toHaveLength(1);
    await expect(
      as(db, { role: "authenticated" }, (d) => d.query("update auctions set status = 'live' where id = $1", [a.auction])),
    ).rejects.toThrow();
  });
});

/** A live auction with two clubs and managers, written as the superuser. */
async function live(lots: { position?: "GK" | "DF" | "MF" | "FW" }[] = [{}, {}, {}]) {
  const season = (await one<{ id: string }>(
    "insert into seasons (number, name, slug, status) values (91, 'Season 91', 'season-91', 'upcoming') returning id",
  )).id;
  const a = (await one<{ id: string }>(
    "insert into auctions (season_id, status, gap_seconds) values ($1, 'live', 0) returning id", [season],
  )).id;
  const clubs = { a: await team("Alpha FC"), b: await team("Beta FC") };
  const mgr = { a: await makeProfile(db, { role: "manager" }), b: await makeProfile(db, { role: "manager" }) };
  for (const k of ["a", "b"] as const) {
    // The teams guard trigger lets only the service role (or teams.manage) change manager_id.
    await as(db, { role: "service_role" }, (d) =>
      d.query("update teams set manager_id = (select id from managers where profile_id = $1) where id = $2", [mgr[k], clubs[k]]));
    await db.query("insert into auction_clubs (auction_id, team_id) values ($1, $2)", [a, clubs[k]]);
  }
  const ids: string[] = [];
  for (const [i, l] of lots.entries()) {
    const p = await player(`Live ${i} ${Math.random().toString(36).slice(2, 7)}`, l.position ?? "MF");
    ids.push((await one<{ id: string }>(
      "insert into auction_lots (auction_id, player_id, position, order_no) values ($1, $2, $3, $4) returning id",
      [a, p, l.position ?? "MF", i + 1],
    )).id);
  }
  await db.query("select auction__advance($1, clock_timestamp())", [a]);
  return { auction: a, clubs, mgr, lots: ids };
}
const bid = (sub: string, lotId: string, amount: number, teamId: string | null = null) =>
  as(db, { role: "authenticated", sub }, (d) =>
    d.query<{ r: { top: number } }>("select auction_place_bid($1, $2, $3) as r", [lotId, amount, teamId]));
const lotRow = (id: string) => one<{ status: string; top_bid_tenths: number | null; top_team_id: string | null; ends_at: Date; sold_team_id: string | null; sold_price_tenths: number | null }>(
  "select * from auction_lots where id = $1", [id]);
const expire = (id: string) => db.query("update auction_lots set ends_at = clock_timestamp() - interval '1 second' where id = $1", [id]);
const tick = (auction: string) => as(db, { role: "anon" }, (d) => d.query("select auction_tick($1)", [auction]));

describe("auction_place_bid (§2.3)", () => {
  it("brings the first player up live with the auction's timer", async () => {
    const x = await live();
    const l = await lotRow(x.lots[0]);
    expect(l.status).toBe("live");
  });

  it("accepts an opening bid of 1.0 and a step above it", async () => {
    const x = await live();
    await bid(x.mgr.a, x.lots[0], 10);
    await bid(x.mgr.b, x.lots[0], 12);
    const l = await lotRow(x.lots[0]);
    expect(l.top_bid_tenths).toBe(12);
    expect(l.top_team_id).toBe(x.clubs.b);
  });

  it("refuses below 1.0, below top + step, against yourself, and above your max", async () => {
    const x = await live();
    await expect(bid(x.mgr.a, x.lots[0], 9)).rejects.toThrow(/opening bid is 1\.0/);
    await bid(x.mgr.a, x.lots[0], 10);
    await expect(bid(x.mgr.b, x.lots[0], 11)).rejects.toThrow(/at least 1\.2/);
    await expect(bid(x.mgr.a, x.lots[0], 20)).rejects.toThrow(/already the highest bidder/);
    await expect(bid(x.mgr.b, x.lots[0], 771)).rejects.toThrow(/max bid \(77\.0/);
  });

  it("tells the leader they are the highest bidder even when the re-bid is too low", async () => {
    const x = await live();
    await bid(x.mgr.a, x.lots[0], 10);
    await expect(bid(x.mgr.a, x.lots[0], 5)).rejects.toThrow(/already the highest bidder/);
  });

  it("refuses a club that is not in the auction, and an admin-only on-behalf bid from a manager", async () => {
    const x = await live();
    const outsider = await makeProfile(db, { role: "manager" });
    await expect(bid(outsider, x.lots[0], 10)).rejects.toThrow(/not in this auction/);
    await expect(bid(x.mgr.a, x.lots[0], 10, x.clubs.b)).rejects.toThrow(/Only an admin/);
  });

  it("resets the clock to T/2 for a bid with T/2 or less left, and leaves it otherwise", async () => {
    const x = await live();
    await db.query("update auction_lots set ends_at = clock_timestamp() + interval '15 seconds' where id = $1", [x.lots[0]]);
    await bid(x.mgr.a, x.lots[0], 10);
    let left = (+(await lotRow(x.lots[0])).ends_at - Date.now()) / 1000;
    expect(left).toBeGreaterThan(13); // unchanged
    await db.query("update auction_lots set ends_at = clock_timestamp() + interval '4 seconds' where id = $1", [x.lots[0]]);
    await bid(x.mgr.b, x.lots[0], 12);
    left = (+(await lotRow(x.lots[0])).ends_at - Date.now()) / 1000;
    expect(left).toBeGreaterThan(9);
    expect(left).toBeLessThan(10.5);
  });

  it("refuses a bid once time is up, or while paused", async () => {
    const x = await live();
    await expire(x.lots[0]);
    await expect(bid(x.mgr.a, x.lots[0], 10)).rejects.toThrow(/Time is up/);
    await db.query("update auctions set status = 'paused' where id = $1", [x.auction]);
    await expect(bid(x.mgr.a, x.lots[0], 10)).rejects.toThrow(/paused/);
  });

  it("blocks outfield bids when the last slots are for goalkeepers (§2.2)", async () => {
    const x = await live([{ position: "MF" }, { position: "GK" }]);
    // Alpha already has 22 outfield players and no goalkeeper: S = 2, G = 2.
    for (let i = 0; i < 22; i += 1) {
      const p = await player(`Filler ${i} ${Math.random().toString(36).slice(2, 7)}`);
      await db.query(
        `insert into auction_lots (auction_id, player_id, position, order_no, status, sold_team_id, sold_price_tenths, sale_seq)
         values ($1, $2, 'MF', $3, 'sold', $4, 10, $5)`, [x.auction, p, 100 + i, x.clubs.a, i + 1]);
    }
    await expect(bid(x.mgr.a, x.lots[0], 10)).rejects.toThrow(/last slots are for goalkeepers/);
    await bid(x.mgr.b, x.lots[0], 10); // Beta is not restricted
  });
});

describe("auction_tick (§2.4, §6.2)", () => {
  it("does nothing before time is up", async () => {
    const x = await live();
    await tick(x.auction);
    expect((await lotRow(x.lots[0])).status).toBe("live");
  });

  it("sells to the top bid when time is up, then brings up the next player in order", async () => {
    const x = await live();
    await bid(x.mgr.a, x.lots[0], 34);
    await expire(x.lots[0]);
    await tick(x.auction); // closes
    const sold = await lotRow(x.lots[0]);
    expect(sold.status).toBe("sold");
    expect(sold.sold_team_id).toBe(x.clubs.a);
    expect(sold.sold_price_tenths).toBe(34);
    await tick(x.auction); // gap is 0: brings up the next
    expect((await lotRow(x.lots[1])).status).toBe("live");
  });

  it("marks a player with no bids unsold", async () => {
    const x = await live();
    await expire(x.lots[0]);
    await tick(x.auction);
    expect((await lotRow(x.lots[0])).status).toBe("unsold");
  });

  it("is idempotent: a second tick on a closed sale changes nothing", async () => {
    const x = await live();
    await bid(x.mgr.a, x.lots[0], 10);
    await expire(x.lots[0]);
    await tick(x.auction);
    await tick(x.auction);
    await tick(x.auction);
    expect((await one<{ n: number }>("select count(*)::int n from auction_lots where status = 'sold'")).n).toBe(1);
  });

  it("pauses with end_of_queue when nothing is left", async () => {
    const x = await live([{}]);
    await expire(x.lots[0]);
    await tick(x.auction);
    await tick(x.auction);
    const a = await one<{ status: string }>("select status from auctions where id = $1", [x.auction]);
    expect(a.status).toBe("paused");
  });
});
