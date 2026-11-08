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
