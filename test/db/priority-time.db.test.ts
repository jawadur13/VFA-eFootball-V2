/**
 * Migration 0058: priority time, the last minutes before every Gameweek
 * deadline, kept on the season.
 */
import { afterEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { applyMigration, as, freshDb, grantCapability, makeProfile, migratedThrough } from "./harness";

let db: PGlite;
afterEach(async () => {
  await db?.close();
});

// The seed (0029) leaves one active season, which is what the setting is for.
const minutes = async () =>
  (await db.query<{ m: number }>("select priority_minutes m from seasons where status = 'active'")).rows[0].m;

describe("0058 priority time", () => {
  it("gives a season that already exists 25 minutes and changes nothing else", async () => {
    db = await migratedThrough("0057_friendlies.sql");
    const read = () => db.query<{ row: object }>("select to_jsonb(s) - 'priority_minutes' as row from seasons s order by number");
    const before = (await read()).rows;

    await applyMigration(db, "0058_priority_time.sql");

    expect(await minutes()).toBe(25);
    expect((await read()).rows).toEqual(before);
  });

  it("takes 0 to 240 minutes and nothing outside them", async () => {
    db = await freshDb();
    for (const ok of [0, 25, 240]) {
      await db.query("update seasons set priority_minutes = $1 where status = 'active'", [ok]);
      expect(await minutes()).toBe(ok);
    }
    for (const bad of [-1, 241])
      await expect(db.query("update seasons set priority_minutes = $1 where status = 'active'", [bad])).rejects.toThrow(
        /seasons_priority_minutes_range/,
      );
  });

  it("is changed by an admin with season.manage, and by nobody else", async () => {
    db = await freshDb();
    const allowed = await makeProfile(db, { role: "admin" });
    const other = await makeProfile(db, { role: "admin" });
    await grantCapability(db, allowed, "season.manage");
    await grantCapability(db, other, "gameweeks.manage");
    const set = (value: number) => (tx: PGlite) =>
      tx.query("update seasons set priority_minutes = $1 where status = 'active'", [value]);

    await as(db, { role: "authenticated", sub: other }, set(5));
    expect(await minutes()).toBe(25);
    await as(db, { role: "authenticated", sub: allowed }, set(40));
    expect(await minutes()).toBe(40);
  });
});
