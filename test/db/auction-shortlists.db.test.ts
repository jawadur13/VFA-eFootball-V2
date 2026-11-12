/**
 * Each manager's auction shortlist (migration 0054): private to the manager,
 * a count-only summary for admins.
 *
 * A refusal through RLS is often silent (a filtered select or delete simply
 * touches no rows), so every "cannot" here is checked by reading the table
 * back as the superuser, not by expecting an error alone.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { as, freshDb, grantCapability, makeProfile } from "./harness";

let db: PGlite;
beforeEach(async () => { db = await freshDb(); });
afterEach(async () => { await db?.close(); });

type Row = Record<string, unknown>;

async function one<T>(sql: string, params: unknown[] = []): Promise<T> {
  return (await db.query<T>(sql, params)).rows[0];
}
const asUser = <T = Row>(sub: string, sql: string, params: unknown[] = []) =>
  as(db, { role: "authenticated", sub }, (d) => d.query<T>(sql, params));
const asAnon = <T = Row>(sql: string, params: unknown[] = []) =>
  as(db, { role: "anon" }, (d) => d.query<T>(sql, params));

let seasonNo = 80;
async function auction(status: "setup" | "live" | "paused" | "finished" | "confirmed" = "setup") {
  seasonNo += 1;
  const season = (await one<{ id: string }>(
    "insert into seasons (number, name, slug, status) values ($1, $2, $3, 'upcoming') returning id",
    [seasonNo, `Season ${seasonNo}`, `season-${seasonNo}`],
  )).id;
  return (await one<{ id: string }>(
    "insert into auctions (season_id, status) values ($1, $2) returning id", [season, status],
  )).id;
}
async function player(name = `P ${Math.random().toString(36).slice(2, 8)}`): Promise<string> {
  return (await one<{ id: string }>(
    "insert into players (name, position) values ($1, 'MF') returning id", [name],
  )).id;
}
/** Every row in the table, read as the superuser (past RLS). */
async function allRows() {
  return (await db.query<{ auction_id: string; profile_id: string; player_id: string }>(
    "select auction_id, profile_id, player_id from auction_shortlists order by profile_id, player_id",
  )).rows;
}
/** Puts a player in an auction's pool (as the superuser), if that auction exists. */
async function pool(a: string, p: string) {
  await db.query(
    `insert into auction_lots (auction_id, player_id, position, order_no)
     select $1, $2, 'MF', coalesce((select max(order_no) from auction_lots where auction_id = $1), 0) + 1
      where exists (select 1 from auctions where id = $1)
     on conflict (auction_id, player_id) do nothing`,
    [a, p],
  );
}
/** Stars a pool player as `sub` (the player is put in the pool first). */
const star = async (sub: string, a: string, p: string) => {
  await pool(a, p);
  return asUser(sub, "insert into auction_shortlists (auction_id, profile_id, player_id) values ($1, $2, $3)", [a, sub, p]);
};

describe("a manager's own shortlist", () => {
  it("can add, read and remove their own stars", async () => {
    const a = await auction();
    const m = await makeProfile(db, { role: "manager" });
    const [p1, p2] = [await player(), await player()];
    await star(m, a, p1);
    await star(m, a, p2);

    const read = await asUser<{ player_id: string }>(m, "select player_id from auction_shortlists where auction_id = $1", [a]);
    expect(read.rows.map((r) => r.player_id).sort()).toEqual([p1, p2].sort());

    const gone = await asUser(m, "delete from auction_shortlists where auction_id = $1 and player_id = $2", [a, p1]);
    expect(gone.affectedRows).toBe(1);
    expect((await allRows()).map((r) => r.player_id)).toEqual([p2]);
  });

  it("starring the same player twice is refused by the key, not duplicated", async () => {
    const a = await auction();
    const m = await makeProfile(db, { role: "manager" });
    const p = await player();
    await star(m, a, p);
    await expect(star(m, a, p)).rejects.toThrow(/duplicate key/);
    // The client's merge uses on conflict do nothing, which stays idempotent.
    await asUser(m, "insert into auction_shortlists (auction_id, player_id) values ($1, $2) on conflict (auction_id, profile_id, player_id) do nothing", [a, p]);
    expect(await allRows()).toHaveLength(1);
  });

  it("fills profile_id from the session when the client leaves it out", async () => {
    const a = await auction();
    const m = await makeProfile(db, { role: "manager" });
    const p = await player();
    await pool(a, p);
    await asUser(m, "insert into auction_shortlists (auction_id, player_id) values ($1, $2)", [a, p]);
    expect(await allRows()).toEqual([{ auction_id: a, profile_id: m, player_id: p }]);
  });

  it("cannot star a player who is not in that auction's pool", async () => {
    const a = await auction();
    const other = await auction();
    const m = await makeProfile(db, { role: "manager" });
    const outside = await player();
    await expect(
      asUser(m, "insert into auction_shortlists (auction_id, player_id) values ($1, $2)", [a, outside]),
    ).rejects.toThrow(/row-level security/);
    // In another auction's pool is not enough either.
    await pool(other, outside);
    await expect(
      asUser(m, "insert into auction_shortlists (auction_id, player_id) values ($1, $2)", [a, outside]),
    ).rejects.toThrow(/row-level security/);
    // One refused row refuses the whole batch (the client then keeps its device list).
    const inside = await player();
    await pool(a, inside);
    await expect(
      asUser(m, "insert into auction_shortlists (auction_id, player_id) values ($1, $2), ($1, $3)", [a, inside, outside]),
    ).rejects.toThrow(/row-level security/);
    expect(await allRows()).toHaveLength(0);
  });

  it("can be edited only by adding and removing (no update)", async () => {
    const a = await auction();
    const m = await makeProfile(db, { role: "manager" });
    const [p1, p2] = [await player(), await player()];
    await star(m, a, p1);
    await expect(
      asUser(m, "update auction_shortlists set player_id = $1 where player_id = $2", [p2, p1]),
    ).rejects.toThrow(/permission denied/);
    expect((await allRows())[0].player_id).toBe(p1);
  });
});

describe("another manager's shortlist", () => {
  it("cannot be read, written for, or removed", async () => {
    const a = await auction();
    const mine = await makeProfile(db, { role: "manager" });
    const theirs = await makeProfile(db, { role: "manager" });
    const p = await player();
    await star(theirs, a, p);

    const read = await asUser(mine, "select * from auction_shortlists");
    expect(read.rows).toHaveLength(0);

    await expect(
      asUser(mine, "insert into auction_shortlists (auction_id, profile_id, player_id) values ($1, $2, $3)", [a, theirs, await player()]),
    ).rejects.toThrow(/row-level security/);

    const del = await asUser(mine, "delete from auction_shortlists where profile_id = $1", [theirs]);
    expect(del.affectedRows).toBe(0);
    expect(await allRows()).toEqual([{ auction_id: a, profile_id: theirs, player_id: p }]);
  });
});

describe("anyone who is not a manager", () => {
  it("anon can do nothing", async () => {
    const a = await auction();
    const m = await makeProfile(db, { role: "manager" });
    const p = await player();
    await star(m, a, p);

    await expect(asAnon("select * from auction_shortlists")).rejects.toThrow(/permission denied/);
    await expect(
      asAnon("insert into auction_shortlists (auction_id, profile_id, player_id) values ($1, $2, $3)", [a, m, await player()]),
    ).rejects.toThrow(/permission denied/);
    await expect(asAnon("delete from auction_shortlists")).rejects.toThrow(/permission denied/);
    await expect(asAnon("select * from auction_shortlist_summary($1)", [a])).rejects.toThrow(/permission denied/);
    expect(await allRows()).toHaveLength(1);
  });

  it("a signed-in user with no manager row can do nothing, even with their own id", async () => {
    const a = await auction();
    const m = await makeProfile(db, { role: "manager" });
    await star(m, a, await player());
    // An admin profile without a manager row, and a login with no profile at all.
    const plainAdmin = await makeProfile(db, { role: "admin" });
    const stranger = randomUUID();
    await db.query("insert into auth.users (id, email) values ($1, $2)", [stranger, `${stranger}@test.invalid`]);

    for (const sub of [plainAdmin, stranger]) {
      expect((await asUser(sub, "select * from auction_shortlists")).rows).toHaveLength(0);
      await expect(star(sub, a, await player())).rejects.toThrow(/row-level security|foreign key/);
      expect((await asUser(sub, "delete from auction_shortlists")).affectedRows).toBe(0);
    }
    expect(await allRows()).toHaveLength(1);
  });

  it("a former manager (manager row removed) loses access to their old rows", async () => {
    const a = await auction();
    const m = await makeProfile(db, { role: "manager" });
    await star(m, a, await player());
    await db.query("delete from managers where profile_id = $1", [m]);
    expect((await asUser(m, "select * from auction_shortlists")).rows).toHaveLength(0);
    expect((await asUser(m, "delete from auction_shortlists")).affectedRows).toBe(0);
    expect(await allRows()).toHaveLength(1);
  });
});

describe("admins: the summary only", () => {
  it("cannot select the table, but can call the count-only summary", async () => {
    const a = await auction("live");
    const adm = await makeProfile(db, { role: "admin", isSuperAdmin: true });
    const [m1, m2, m3] = [
      await makeProfile(db, { role: "manager" }),
      await makeProfile(db, { role: "manager" }),
      await makeProfile(db, { role: "manager" }),
    ];
    const [p1, p2, p3] = [await player(), await player(), await player()];
    for (const m of [m1, m2, m3]) await star(m, a, p1);
    await star(m1, a, p2);
    // Another auction's stars never leak into this one's counts.
    const other = await auction();
    await star(m2, other, p2);
    await star(m2, other, p3);

    expect((await asUser(adm, "select * from auction_shortlists")).rows).toHaveLength(0);

    const res = await asUser<{ player_id: string; clubs: number }>(
      adm, "select * from auction_shortlist_summary($1) order by clubs desc", [a],
    );
    expect(res.rows).toEqual([{ player_id: p1, clubs: 3 }, { player_id: p2, clubs: 1 }]);
    // Counts only: the result has exactly these two columns, never a profile or club id.
    expect(res.fields.map((f) => f.name)).toEqual(["player_id", "clubs"]);
  });

  it("works for an admin holding just auction.run", async () => {
    const a = await auction();
    const adm = await makeProfile(db, { role: "admin" });
    await grantCapability(db, adm, "auction.run");
    const m = await makeProfile(db, { role: "manager" });
    const p = await player();
    await star(m, a, p);
    const res = await asUser(adm, "select * from auction_shortlist_summary($1)", [a]);
    expect(res.rows).toEqual([{ player_id: p, clubs: 1 }]);
  });

  it("refuses a manager, and an admin without auction.run", async () => {
    const a = await auction();
    const m = await makeProfile(db, { role: "manager" });
    await star(m, a, await player());
    await expect(asUser(m, "select * from auction_shortlist_summary($1)", [a])).rejects.toThrow(/auction\.run/);
    const other = await makeProfile(db, { role: "admin" });
    await grantCapability(db, other, "players.manage");
    await expect(asUser(other, "select * from auction_shortlist_summary($1)", [a])).rejects.toThrow(/auction\.run/);
  });
});

describe("an auction with no stars", () => {
  it("the summary returns an empty list", async () => {
    const a = await auction();
    const adm = await makeProfile(db, { role: "admin", isSuperAdmin: true });
    const res = await asUser(adm, "select * from auction_shortlist_summary($1)", [a]);
    expect(res.rows).toEqual([]);
  });
});

describe("when stars can be added", () => {
  it("adds in setup, live and paused; refuses once finished or confirmed", async () => {
    const m = await makeProfile(db, { role: "manager" });
    for (const s of ["setup", "live", "paused"] as const) await star(m, await auction(s), await player());
    for (const s of ["finished", "confirmed"] as const) {
      await expect(star(m, await auction(s), await player())).rejects.toThrow(/row-level security/);
    }
    expect(await allRows()).toHaveLength(3);
  });

  it("still removes after the auction has finished", async () => {
    const a = await auction("live");
    const m = await makeProfile(db, { role: "manager" });
    await star(m, a, await player());
    await db.query("update auctions set status = 'finished' where id = $1", [a]);
    expect((await asUser(m, "delete from auction_shortlists where auction_id = $1", [a])).affectedRows).toBe(1);
    expect(await allRows()).toHaveLength(0);
  });

  it("refuses an auction that does not exist", async () => {
    const m = await makeProfile(db, { role: "manager" });
    await expect(star(m, randomUUID(), await player())).rejects.toThrow(/row-level security|foreign key/);
  });
});

describe("cascade", () => {
  it("deleting the auction removes its shortlists", async () => {
    const a = await auction();
    const keep = await auction();
    const m = await makeProfile(db, { role: "manager" });
    await star(m, a, await player());
    await star(m, keep, await player());
    await db.query("delete from auctions where id = $1", [a]);
    expect((await allRows()).map((r) => r.auction_id)).toEqual([keep]);
  });
});
