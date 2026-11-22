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

  // The owner's timer rule (0055), T = 20 s.
  const leftNow = async (id: string) => (+(await lotRow(id)).ends_at - Date.now()) / 1000;
  const late = async (id: string) => (await one<{ late_bids: number }>("select late_bids from auction_lots where id = $1", [id])).late_bids;
  const setLeft = (id: string, secs: number) =>
    db.query(`update auction_lots set ends_at = clock_timestamp() + interval '${secs} seconds' where id = $1`, [id]);

  it("resets the clock to T for a bid with more than T/2 left", async () => {
    const x = await live();
    await setLeft(x.lots[0], 15);
    await bid(x.mgr.a, x.lots[0], 10);
    const left = await leftNow(x.lots[0]);
    expect(left).toBeGreaterThan(19);
    expect(left).toBeLessThan(20.5);
    expect(await late(x.lots[0])).toBe(0);
  });

  it("resets the clock to T/2 for a bid with T/2 or less left", async () => {
    const x = await live();
    await setLeft(x.lots[0], 4);
    await bid(x.mgr.a, x.lots[0], 10);
    const left = await leftNow(x.lots[0]);
    expect(left).toBeGreaterThan(9);
    expect(left).toBeLessThan(10.5);
    expect(await late(x.lots[0])).toBe(1);
  });

  it("the 5th late bid in a row resets the clock to T, and the count starts again", async () => {
    const x = await live();
    const who = [x.mgr.a, x.mgr.b];
    for (let i = 0; i < 6; i++) {
      await setLeft(x.lots[0], 4);
      await bid(who[i % 2], x.lots[0], 10 + i * 2);
      const left = await leftNow(x.lots[0]);
      if (i === 4) {
        expect(left).toBeGreaterThan(19);
        expect(await late(x.lots[0])).toBe(0);
      } else {
        expect(left).toBeLessThan(10.5);
        expect(await late(x.lots[0])).toBe(i < 4 ? i + 1 : 1);
      }
    }
  });

  it("a bid with more than T/2 left breaks the run of late bids", async () => {
    const x = await live();
    await setLeft(x.lots[0], 4);
    await bid(x.mgr.a, x.lots[0], 10);
    await setLeft(x.lots[0], 4);
    await bid(x.mgr.b, x.lots[0], 12);
    expect(await late(x.lots[0])).toBe(2);
    await setLeft(x.lots[0], 15);
    await bid(x.mgr.a, x.lots[0], 14);
    expect(await late(x.lots[0])).toBe(0);
    expect(await leftNow(x.lots[0])).toBeGreaterThan(19);
  });

  it("the next player comes up with no late bids", async () => {
    const x = await live();
    await setLeft(x.lots[0], 4);
    await bid(x.mgr.a, x.lots[0], 10);
    await db.query("update auction_lots set late_bids = 3 where id = $1", [x.lots[1]]);
    await expire(x.lots[0]);
    await tick(x.auction); // sells lot 0
    await tick(x.auction); // gap 0: lot 1 comes up
    expect((await lotRow(x.lots[1])).status).toBe("live");
    expect(await late(x.lots[1])).toBe(0);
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

async function admin() {
  return makeProfile(db, { role: "admin", isSuperAdmin: true });
}
const run = <T = unknown>(sub: string, sql: string, params: unknown[] = []) =>
  as(db, { role: "authenticated", sub }, (d) => d.query<T>(sql, params));

/** The real path: create → clubs → pool → start, through the admin functions. */
async function viaAdmin(positions: ("GK" | "DF" | "MF" | "FW")[] = ["MF", "MF", "MF"]) {
  const adm = await admin();
  await db.query("update seasons set status = 'upcoming' where status = 'active'"); // confirm refuses while another season is active
  const season = (await one<{ id: string }>(
    "insert into seasons (number, name, slug, status) values (92, 'Season 92', 'season-92', 'upcoming') returning id",
  )).id;
  const clubs = { a: await team("Gamma FC"), b: await team("Delta FC") };
  const mgr = { a: await makeProfile(db, { role: "manager" }), b: await makeProfile(db, { role: "manager" }) };
  for (const k of ["a", "b"] as const)
    await as(db, { role: "service_role" }, (d) =>
      d.query("update teams set manager_id = (select id from managers where profile_id = $1) where id = $2", [mgr[k], clubs[k]]));
  const auction = (await run<{ id: string }>(adm, "select auction_create($1) as id", [season])).rows[0].id;
  await run(adm, "select auction_set_clubs($1, $2)", [auction, [clubs.a, clubs.b]]);
  const rows = [];
  for (const [i, pos] of positions.entries())
    rows.push({ player_id: await player(`Pool ${i} ${Math.random().toString(36).slice(2, 7)}`, pos), position: pos, prev_club_name: null });
  await run(adm, "select auction_add_lots($1, $2::jsonb)", [auction, JSON.stringify(rows)]);
  await run(adm, "select auction_settings($1, 20, 2, 0)", [auction]);
  const lots = (await db.query<{ id: string }>("select id from auction_lots where auction_id = $1 order by order_no", [auction])).rows.map((r) => r.id);
  return { adm, season, auction, clubs, mgr, lots };
}

describe("admin functions (§4)", () => {
  it("refuses a non-admin", async () => {
    const m = await makeProfile(db, { role: "manager" });
    const season = (await one<{ id: string }>("insert into seasons (number, name, slug, status) values (93, 'S93', 's-93', 'upcoming') returning id")).id;
    await expect(run(m, "select auction_create($1)", [season])).rejects.toThrow(/auction\.run/);
  });

  it("refuses the same player twice in the pool (D2)", async () => {
    const x = await viaAdmin();
    const dupe = (await one<{ player_id: string }>("select player_id from auction_lots where id = $1", [x.lots[0]])).player_id;
    await expect(
      run(x.adm, "select auction_add_lots($1, $2::jsonb)", [x.auction, JSON.stringify([{ player_id: dupe, position: "MF", prev_club_name: null }])]),
    ).rejects.toThrow();
  });

  it("keeps at most two players per club, ranked 1 and 2, and only in setup", async () => {
    const x = await viaAdmin(["MF", "MF", "MF", "MF"]);
    await run(x.adm, "select auction_keep($1, $2)", [x.lots[0], x.clubs.a]);
    await run(x.adm, "select auction_keep($1, $2)", [x.lots[1], x.clubs.a]);
    await expect(run(x.adm, "select auction_keep($1, $2)", [x.lots[2], x.clubs.a])).rejects.toThrow(/at most 2/);
    const s = await one<{ start_tenths: number }>("select * from auction_club_state($1) where team_id = $2", [x.auction, x.clubs.a]);
    expect(s.start_tenths).toBe(820);
    await run(x.adm, "select auction_unkeep($1)", [x.lots[0]]);
    expect((await one<{ keep_rank: number }>("select keep_rank from auction_lots where id = $1", [x.lots[1]])).keep_rank).toBe(1);
  });

  it("start refuses a club with no manager login", async () => {
    const x = await viaAdmin();
    await as(db, { role: "service_role" }, (d) => d.query("update teams set manager_id = null where id = $1", [x.clubs.b]));
    await expect(run(x.adm, "select auction_start($1)", [x.auction])).rejects.toThrow(/no manager login/);
  });

  it("pause freezes the clock; resume restores the time left", async () => {
    const x = await viaAdmin();
    await run(x.adm, "select auction_start($1)", [x.auction]);
    await db.query("update auction_lots set ends_at = clock_timestamp() + interval '8 seconds' where id = $1", [x.lots[0]]);
    await run(x.adm, "select auction_pause($1)", [x.auction]);
    const paused = await one<{ paused_remaining_ms: number }>("select paused_remaining_ms from auctions where id = $1", [x.auction]);
    expect(paused.paused_remaining_ms).toBeGreaterThan(7000);
    await run(x.adm, "select auction_resume($1)", [x.auction]);
    const left = (+(await lotRow(x.lots[0])).ends_at - Date.now()) / 1000;
    expect(left).toBeGreaterThan(7);
  });

  it("pick brings any player up next, then the fixed order continues (D10)", async () => {
    const x = await viaAdmin(["MF", "MF", "MF", "MF"]);
    await run(x.adm, "select auction_start($1)", [x.auction]); // lot 0 live
    await expire(x.lots[0]);
    await tick(x.auction); // lot 0 unsold, gap 0
    await run(x.adm, "select auction_pause($1)", [x.auction]);
    await run(x.adm, "select auction_pick($1)", [x.lots[3]]);
    await run(x.adm, "select auction_resume($1)", [x.auction]);
    expect((await lotRow(x.lots[3])).status).toBe("live");
    await expire(x.lots[3]);
    await tick(x.auction);
    await tick(x.auction);
    expect((await lotRow(x.lots[1])).status).toBe("live"); // order resumes after lot 0
  });

  it("requeue sends an unsold player to the end of the order (D9)", async () => {
    const x = await viaAdmin(["MF", "MF"]);
    await run(x.adm, "select auction_start($1)", [x.auction]);
    await expire(x.lots[0]);
    await tick(x.auction);
    await run(x.adm, "select auction_requeue($1)", [x.lots[0]]);
    const r = await one<{ status: string; order_no: number }>("select status, order_no from auction_lots where id = $1", [x.lots[0]]);
    expect(r.status).toBe("queued");
    expect(r.order_no).toBe(3);
  });

  it("undo reverses only the last sale, once, and restores the club exactly (D12)", async () => {
    const x = await viaAdmin(["MF", "MF", "MF"]);
    await run(x.adm, "select auction_start($1)", [x.auction]);
    await bid(x.mgr.a, x.lots[0], 50); await expire(x.lots[0]); await tick(x.auction); await tick(x.auction);
    const before = await one("select * from auction_club_state($1) where team_id = $2", [x.auction, x.clubs.a]);
    await bid(x.mgr.a, x.lots[1], 80); await expire(x.lots[1]); await tick(x.auction);
    await run(x.adm, "select auction_pause($1)", [x.auction]);
    await run(x.adm, "select auction_undo_last($1)", [x.auction]);
    expect((await lotRow(x.lots[1])).status).toBe("queued");
    expect(await one("select * from auction_club_state($1) where team_id = $2", [x.auction, x.clubs.a])).toEqual(before);
    expect((await one<{ n: number }>("select count(*)::int n from auction_bids where lot_id = $1 and void", [x.lots[1]])).n).toBe(1);
    await expect(run(x.adm, "select auction_undo_last($1)", [x.auction])).rejects.toThrow(/Nothing to undo/);
  });

  it("finish → confirm writes Season squads for sold and kept players only", async () => {
    const x = await viaAdmin(["GK", "MF", "MF"]);
    await run(x.adm, "select auction_keep($1, $2)", [x.lots[0], x.clubs.b]);
    await run(x.adm, "select auction_start($1)", [x.auction]); // lot 1 live (lot 0 kept)
    await bid(x.mgr.a, x.lots[1], 30); await expire(x.lots[1]); await tick(x.auction); await tick(x.auction);
    await expire(x.lots[2]); await tick(x.auction); // unsold
    await run(x.adm, "select auction_finish($1)", [x.auction]);
    await expect(run(x.adm, "select auction_confirm($1, 'yes')", [x.auction])).rejects.toThrow(/Type CONFIRM SEASON 92/);
    await run(x.adm, "select auction_confirm($1, 'CONFIRM SEASON 92')", [x.auction]);
    const rows = (await db.query<{ team_id: string }>("select team_id from roster_memberships where season_id = $1 and left_on is null", [x.season])).rows;
    expect(rows.map((r) => r.team_id).sort()).toEqual([x.clubs.a, x.clubs.b].sort());
    const p = await one<{ team_id: string }>("select team_id from players where id = (select player_id from auction_lots where id = $1)", [x.lots[1]]);
    expect(p.team_id).toBe(x.clubs.a);
    expect((await one<{ status: string }>("select status from auctions where id = $1", [x.auction])).status).toBe("confirmed");
  });
  it("confirm refuses while another season is active", async () => {
    const x = await viaAdmin(["GK", "MF"]);
    await run(x.adm, "select auction_start($1)", [x.auction]);
    await run(x.adm, "select auction_finish($1)", [x.auction]);
    await db.query("insert into seasons (number, name, slug, status) values (94, 'Season 94', 'season-94', 'active')");
    await expect(run(x.adm, "select auction_confirm($1, 'CONFIRM SEASON 92')", [x.auction])).rejects.toThrow(/Close .* first/);
    await db.query("delete from seasons where number = 94");
  });

  it("finish refuses while the current player has a top bid", async () => {
    const x = await viaAdmin();
    await run(x.adm, "select auction_start($1)", [x.auction]);
    await bid(x.mgr.a, x.lots[0], 10);
    await expect(run(x.adm, "select auction_finish($1)", [x.auction])).rejects.toThrow(/Let the current player close first/);
  });

  it("undo refuses once the next player has a bid", async () => {
    const x = await viaAdmin();
    await run(x.adm, "select auction_start($1)", [x.auction]);
    await bid(x.mgr.a, x.lots[0], 50); await expire(x.lots[0]); await tick(x.auction); await tick(x.auction);
    await bid(x.mgr.b, x.lots[1], 10);
    await expect(run(x.adm, "select auction_undo_last($1)", [x.auction])).rejects.toThrow(/before the next player gets a bid/);
  });

  describe("undo the last 1 to 5 sales (0056)", () => {
    /** Sells the live player to `who` for `amount`, then brings up the next (gap 0). */
    const sell = async (x: Awaited<ReturnType<typeof viaAdmin>>, i: number, who: "a" | "b", amount: number) => {
      await bid(x.mgr[who], x.lots[i], amount); await expire(x.lots[i]); await tick(x.auction); await tick(x.auction);
    };
    const clubState = (x: Awaited<ReturnType<typeof viaAdmin>>, k: "a" | "b") =>
      one("select * from auction_club_state($1) where team_id = $2", [x.auction, x.clubs[k]]);

    it("undoes the latest n sales, restores the clubs, voids the bids, and makes the earlier sales final", async () => {
      const x = await viaAdmin(["MF", "MF", "MF", "MF", "MF"]);
      await run(x.adm, "select auction_start($1)", [x.auction]);
      await sell(x, 0, "a", 50);
      const a0 = await clubState(x, "a"), b0 = await clubState(x, "b");
      await sell(x, 1, "b", 30);
      await sell(x, 2, "a", 20);
      await sell(x, 3, "b", 15); // lot 4 is now live, no bid
      await run(x.adm, "select auction_pause($1)", [x.auction]);
      await run(x.adm, "select auction_undo_sales($1, 3)", [x.auction]);

      for (const i of [1, 2, 3]) expect((await lotRow(x.lots[i])).status).toBe("queued");
      expect((await lotRow(x.lots[0])).status).toBe("sold");
      expect(await clubState(x, "a")).toEqual(a0);
      expect(await clubState(x, "b")).toEqual(b0);
      const voided = await one<{ n: number }>("select count(*)::int n from auction_bids where lot_id = any($1) and void", [[x.lots[1], x.lots[2], x.lots[3]]]);
      expect(voided.n).toBe(3);
      const events = await one<{ n: number }>("select count(*)::int n from auction_events where auction_id = $1 and kind = 'undo'", [x.auction]);
      expect(events.n).toBe(3);
      await expect(run(x.adm, "select auction_undo_sales($1, 1)", [x.auction])).rejects.toThrow(/Nothing to undo/);
      await expect(run(x.adm, "select auction_undo_last($1)", [x.auction])).rejects.toThrow(/Nothing to undo/);
    });

    it("brings the undone players up again next, in the order they were sold, then the order continues", async () => {
      const x = await viaAdmin(["MF", "MF", "MF", "MF", "MF"]);
      await run(x.adm, "select auction_start($1)", [x.auction]);
      await sell(x, 0, "a", 10);
      await sell(x, 1, "b", 10);
      await sell(x, 2, "a", 10); // lot 3 is now live, no bid
      await run(x.adm, "select auction_pause($1)", [x.auction]);
      await run(x.adm, "select auction_undo_sales($1, 2)", [x.auction]);
      await run(x.adm, "select auction_resume($1)", [x.auction]);
      // The player on the block when the undo happened finishes first (no bid: unsold).
      expect((await lotRow(x.lots[3])).status).toBe("live");
      const seen: string[] = [];
      for (let k = 0; k < 3; k++) {
        const cur = (await one<{ current_lot_id: string }>("select current_lot_id from auctions where id = $1", [x.auction])).current_lot_id;
        await expire(cur); await tick(x.auction); await tick(x.auction);
        seen.push((await one<{ current_lot_id: string }>("select current_lot_id from auctions where id = $1", [x.auction])).current_lot_id);
      }
      expect(seen).toEqual([x.lots[1], x.lots[2], x.lots[4]]);
    });

    it("works while live too, and one sale matches auction_undo_last", async () => {
      const x = await viaAdmin(["MF", "MF", "MF"]);
      await run(x.adm, "select auction_start($1)", [x.auction]);
      await sell(x, 0, "a", 40);
      await run(x.adm, "select auction_undo_sales($1, 1)", [x.auction]);
      expect((await lotRow(x.lots[0])).status).toBe("queued");
      const a = await one<{ next_lot_id: string }>("select next_lot_id from auctions where id = $1", [x.auction]);
      expect(a.next_lot_id).toBe(x.lots[0]);
    });

    it("refuses a bad count, more than are open, a bid on the current player, and a non-admin", async () => {
      const x = await viaAdmin(["MF", "MF", "MF", "MF"]);
      await run(x.adm, "select auction_start($1)", [x.auction]);
      await expect(run(x.adm, "select auction_undo_sales($1, 1)", [x.auction])).rejects.toThrow(/Nothing to undo/);
      await sell(x, 0, "a", 10);
      await sell(x, 1, "b", 10);
      await expect(run(x.adm, "select auction_undo_sales($1, 0)", [x.auction])).rejects.toThrow(/Choose 1 to 5/);
      await expect(run(x.adm, "select auction_undo_sales($1, 6)", [x.auction])).rejects.toThrow(/Choose 1 to 5/);
      await expect(run(x.adm, "select auction_undo_sales($1, 3)", [x.auction])).rejects.toThrow(/Only 2 of the latest sales/);
      await expect(run(x.mgr.a, "select auction_undo_sales($1, 1)", [x.auction])).rejects.toThrow(/Permission denied/);
      await bid(x.mgr.a, x.lots[2], 10);
      await expect(run(x.adm, "select auction_undo_sales($1, 2)", [x.auction])).rejects.toThrow(/before the next player gets a bid/);
      expect((await lotRow(x.lots[0])).status).toBe("sold");
      expect((await lotRow(x.lots[1])).status).toBe("sold");
    });
  });

  it("confirm leaves unsold players alone, moves kept ones, and closes an open spell on another club", async () => {
    const x = await viaAdmin(["GK", "MF", "MF"]);
    const pid = async (lotId: string) => (await one<{ player_id: string }>("select player_id from auction_lots where id = $1", [lotId])).player_id;
    const [gk, sold, unsold] = [await pid(x.lots[0]), await pid(x.lots[1]), await pid(x.lots[2])];
    await db.query(
      "insert into roster_memberships (season_id, team_id, player_id, name, position, joined_on) values ($1, $2, $3, 'Old', 'MF', current_date - 5)",
      [x.season, x.clubs.b, sold]);
    await run(x.adm, "select auction_keep($1, $2)", [x.lots[0], x.clubs.b]);
    await run(x.adm, "select auction_start($1)", [x.auction]);
    await bid(x.mgr.a, x.lots[1], 30); await expire(x.lots[1]); await tick(x.auction); await tick(x.auction);
    await expire(x.lots[2]); await tick(x.auction);
    await run(x.adm, "select auction_finish($1)", [x.auction]);
    const res = (await run<{ r: { players_written: number; spells_opened: number; players_released: number } }>(x.adm, "select auction_confirm($1, 'confirm season 92') as r", [x.auction])).rows[0].r;
    expect(res).toEqual({ players_written: 2, spells_opened: 2, players_released: 0 });
    const team = async (id: string) => (await one<{ team_id: string | null }>("select team_id from players where id = $1", [id])).team_id;
    expect(await team(gk)).toBe(x.clubs.b);
    expect(await team(sold)).toBe(x.clubs.a);
    expect(await team(unsold)).toBeNull();
    const old = await one<{ left_on: unknown }>("select left_on from roster_memberships where player_id = $1 and team_id = $2 and season_id = $3", [sold, x.clubs.b, x.season]);
    expect(old.left_on).not.toBeNull();
  });

  it("confirm releases players at participating clubs who were not bought or kept; others untouched", async () => {
    const x = await viaAdmin(["MF", "MF"]);
    const other = await team("Omega FC");
    const pid = async (lotId: string) => (await one<{ player_id: string }>("select player_id from auction_lots where id = $1", [lotId])).player_id;
    const soldP = await pid(x.lots[0]);
    const atA = await player("Left At A"); const atB = await player("Left At B"); const outsider = await player("Outsider");
    await as(db, { role: "service_role" }, async (d) => {
      await d.query("update players set team_id = $1, captain_rank = 1 where id = $2", [x.clubs.a, atA]);
      await d.query("update players set team_id = $1 where id = $2", [x.clubs.b, atB]);
      await d.query("update players set team_id = $1 where id = $2", [other, outsider]);
      await d.query("update players set team_id = $1 where id = $2", [x.clubs.b, soldP]); // sold to A: moves, not released
    });
    const other2 = (await one<{ id: string }>(
      "insert into seasons (number, name, slug, status) values (91, 'Season 91', 'season-91', 'completed') returning id")).id;
    const spell = async (sid: string, pl: string) => (await one<{ id: string }>(
      "insert into roster_memberships (season_id, team_id, player_id, name, position, joined_on) values ($1, $2, $3, 'X', 'MF', current_date - 3) returning id",
      [sid, x.clubs.a, pl])).id;
    const sIn = await spell(x.season, atA);
    const sOut = await spell(other2, atA);
    await run(x.adm, "select auction_start($1)", [x.auction]);
    await bid(x.mgr.a, x.lots[0], 30); await expire(x.lots[0]); await tick(x.auction); await tick(x.auction);
    await expire(x.lots[1]); await tick(x.auction);
    await run(x.adm, "select auction_finish($1)", [x.auction]);
    const res = (await run<{ r: { players_released: number } }>(x.adm, "select auction_confirm($1, 'CONFIRM SEASON 92') as r", [x.auction])).rows[0].r;
    expect(res.players_released).toBe(2);
    const row = async (id: string) => await one<{ team_id: string | null; captain_rank: number | null }>("select team_id, captain_rank from players where id = $1", [id]);
    expect(await row(atA)).toEqual({ team_id: null, captain_rank: null });
    expect((await row(atB)).team_id).toBeNull();
    expect((await row(outsider)).team_id).toBe(other);
    expect((await row(soldP)).team_id).toBe(x.clubs.a);
    const ev = await one<{ payload: { players_released: number } }>("select payload from auction_events where auction_id = $1 and kind = 'confirm'", [x.auction]);
    expect(ev.payload.players_released).toBe(2);
    const left = async (id: string) => (await one<{ left_on: unknown }>("select left_on from roster_memberships where id = $1", [id])).left_on;
    expect(await left(sIn)).not.toBeNull();
    expect(await left(sOut)).toBeNull();
  });

  it("confirm keeps a player already at the club that keeps them, with their captain rank", async () => {
    const x = await viaAdmin(["MF", "MF"]);
    const p = (await one<{ player_id: string }>("select player_id from auction_lots where id = $1", [x.lots[0]])).player_id;
    await as(db, { role: "service_role" }, (d) => d.query("update players set team_id = $1, captain_rank = 1 where id = $2", [x.clubs.b, p]));
    await run(x.adm, "select auction_keep($1, $2)", [x.lots[0], x.clubs.b]);
    await run(x.adm, "select auction_start($1)", [x.auction]);
    await expire(x.lots[1]); await tick(x.auction);
    await run(x.adm, "select auction_finish($1)", [x.auction]);
    const res = (await run<{ r: { players_released: number } }>(x.adm, "select auction_confirm($1, 'CONFIRM SEASON 92') as r", [x.auction])).rows[0].r;
    expect(res.players_released).toBe(0);
    const row = await one<{ team_id: string; captain_rank: number }>("select team_id, captain_rank from players where id = $1", [p]);
    expect(row).toEqual({ team_id: x.clubs.b, captain_rank: 1 });
  });

  it("add_lots keeps input order and refuses a retired player", async () => {
    const x = await viaAdmin(["MF"]);
    const ids = [await player("Zed Order"), await player("Amy Order"), await player("Mid Order")];
    await run(x.adm, "select auction_add_lots($1, $2::jsonb)", [x.auction, JSON.stringify(ids.map((id) => ({ player_id: id, position: "MF", prev_club_name: null })))]);
    const order = (await db.query<{ player_id: string }>("select player_id from auction_lots where auction_id = $1 and order_no > 1 order by order_no", [x.auction])).rows.map((r) => r.player_id);
    expect(order).toEqual(ids);
    const r = await player("Retired Guy");
    await as(db, { role: "service_role" }, (d) => d.query("update players set status = 'retired' where id = $1", [r]));
    await expect(
      run(x.adm, "select auction_add_lots($1, $2::jsonb)", [x.auction, JSON.stringify([{ player_id: r, position: "MF", prev_club_name: null }])]),
    ).rejects.toThrow(/retired player cannot join the pool/);
  });

  it("reopen returns a finished auction to paused", async () => {
    const x = await viaAdmin();
    await run(x.adm, "select auction_start($1)", [x.auction]);
    await run(x.adm, "select auction_finish($1)", [x.auction]);
    await run(x.adm, "select auction_reopen($1)", [x.auction]);
    expect((await one<{ status: string }>("select status from auctions where id = $1", [x.auction])).status).toBe("paused");
  });
});

describe("pool categories (0053)", () => {
  /** viaAdmin's auction, still in setup (viaAdmin does not start it). */
  async function withCategories() {
    const x = await viaAdmin(["GK", "MF", "FW", "DF"]);
    const add = async (name: string) =>
      (await run<{ id: string }>(x.adm, "select auction_category_add($1, $2) as id", [x.auction, name])).rows[0].id;
    return { ...x, add };
  }
  const catOf = async (lot: string) =>
    (await one<{ category_id: string | null }>("select category_id from auction_lots where id = $1", [lot])).category_id;

  it("adds, renames, refuses duplicates, and moves players", async () => {
    const x = await withCategories();
    const marquee = await x.add("Marquee");
    const a = await x.add("Category A");
    await expect(x.add(" marquee ")).rejects.toThrow(/already exists/);
    await run(x.adm, "select auction_category_rename($1, $2)", [a, "Gold"]);
    await expect(run(x.adm, "select auction_category_rename($1, $2)", [a, "MARQUEE"])).rejects.toThrow(/already exists/);
    const moved = (await run<{ n: number }>(x.adm, "select auction_set_category($1, $2, $3) as n", [x.auction, [x.lots[0], x.lots[1]], marquee])).rows[0].n;
    expect(moved).toBe(2);
    expect(await catOf(x.lots[0])).toBe(marquee);
    await run(x.adm, "select auction_set_category($1, $2, $3)", [x.auction, [x.lots[0]], a]);
    expect(await catOf(x.lots[0])).toBe(a);
    await run(x.adm, "select auction_set_category($1, $2, null)", [x.auction, [x.lots[0]]]);
    expect(await catOf(x.lots[0])).toBeNull();
  });

  it("deleting a category leaves its players in the pool, uncategorised", async () => {
    const x = await withCategories();
    const c = await x.add("Doomed");
    await run(x.adm, "select auction_set_category($1, $2, $3)", [x.auction, [x.lots[2]], c]);
    await run(x.adm, "select auction_category_delete($1)", [c]);
    expect(await catOf(x.lots[2])).toBeNull();
    expect((await one<{ n: number }>("select count(*)::int n from auction_lots where auction_id = $1", [x.auction])).n).toBe(4);
  });

  it("refuses a category from another auction and a player from another auction", async () => {
    const x = await withCategories();
    const c = await x.add("Mine");
    await db.query("insert into seasons (number, name, slug, status) values (94, 'S94', 's-94', 'upcoming')");
    const other = (await run<{ id: string }>(x.adm, "select auction_create((select id from seasons where number = 94)) as id")).rows[0].id;
    await expect(run(x.adm, "select auction_set_category($1, $2, $3)", [other, [x.lots[0]], c])).rejects.toThrow(/not in this auction/);
    const theirs = (await run<{ id: string }>(x.adm, "select auction_category_add($1, 'Theirs') as id", [other])).rows[0].id;
    await expect(run(x.adm, "select auction_set_category($1, $2, $3)", [x.auction, [x.lots[0]], theirs])).rejects.toThrow(/not in this auction/);
  });

  it("re-sorts the selling order by category, keeping order inside each, uncategorised last", async () => {
    const x = await withCategories(); // lots in order: 0 1 2 3
    const first = await x.add("First");
    const second = await x.add("Second");
    await run(x.adm, "select auction_set_category($1, $2, $3)", [x.auction, [x.lots[3], x.lots[1]], first]);
    await run(x.adm, "select auction_set_category($1, $2, $3)", [x.auction, [x.lots[2]], second]);
    await run(x.adm, "select auction_category_reorder($1, $2)", [x.auction, [second, first]]);
    await run(x.adm, "select auction_order_by_category($1)", [x.auction]);
    const order = (await db.query<{ id: string }>("select id from auction_lots where auction_id = $1 order by order_no", [x.auction])).rows.map((r) => r.id);
    expect(order).toEqual([x.lots[2], x.lots[1], x.lots[3], x.lots[0]]);
  });

  it("is admin-only, and the table is read-only to clients", async () => {
    const x = await withCategories();
    const c = await x.add("Locked");
    await expect(run(x.mgr.a, "select auction_category_rename($1, 'Hacked')", [c])).rejects.toThrow(/auction\.run/);
    await expect(run(x.mgr.a, "update auction_categories set name = 'Hacked' where id = $1", [c])).rejects.toThrow();
    const seen = await as(db, { role: "anon" }, (d) => d.query("select name from auction_categories"));
    expect(seen.rows).toEqual([{ name: "Locked" }]);
  });

  it("orders by category only in setup; renaming still works while live", async () => {
    const x = await withCategories();
    const c = await x.add("Live one");
    await run(x.adm, "select auction_start($1)", [x.auction]);
    await expect(run(x.adm, "select auction_order_by_category($1)", [x.auction])).rejects.toThrow(/Not possible/);
    await run(x.adm, "select auction_category_rename($1, 'Renamed live')", [c]);
    expect((await one<{ name: string }>("select name from auction_categories where id = $1", [c])).name).toBe("Renamed live");
  });
});
