/**
 * Migration 0059: a small copy of each crest, cleared when the crest changes.
 */
import { afterEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { applyMigration, freshDb, migratedThrough } from "./harness";

let db: PGlite;
afterEach(async () => {
  await db?.close();
});

const addTeam = async () =>
  (
    await db.query<{ id: string }>(
      "insert into teams (name, short_name, slug, logo_url) values ('Thumb FC', 'THU', 'thumb-fc', 'https://x/crest.png') returning id",
    )
  ).rows[0].id;
const thumbOf = async (id: string) =>
  (await db.query<{ t: string | null }>("select logo_thumb_url t from teams where id = $1", [id])).rows[0].t;

describe("0059 team logo thumbs", () => {
  it("adds the column without touching existing crests", async () => {
    db = await migratedThrough("0058_priority_time.sql");
    const id = await addTeam();
    await applyMigration(db, "0059_team_logo_thumbs.sql");
    const { rows } = await db.query<{ logo_url: string }>("select logo_url from teams where id = $1", [id]);
    expect(rows[0].logo_url).toBe("https://x/crest.png");
    expect(await thumbOf(id)).toBeNull();
  });

  it("clears the copy when the crest changes on its own", async () => {
    db = await freshDb();
    const id = await addTeam();
    await db.query("update teams set logo_thumb_url = 'https://x/thumb-a.webp' where id = $1", [id]);
    await db.query("update teams set logo_url = 'https://x/new.png' where id = $1", [id]);
    expect(await thumbOf(id)).toBeNull();
  });

  it("keeps a copy set in the same update as the crest", async () => {
    db = await freshDb();
    const id = await addTeam();
    await db.query("update teams set logo_url = 'https://x/new.png', logo_thumb_url = 'https://x/thumb-b.webp' where id = $1", [id]);
    expect(await thumbOf(id)).toBe("https://x/thumb-b.webp");
  });

  it("leaves the copy alone when something else changes", async () => {
    db = await freshDb();
    const id = await addTeam();
    await db.query("update teams set logo_thumb_url = 'https://x/thumb-c.webp' where id = $1", [id]);
    await db.query("update teams set bio = 'New bio' where id = $1", [id]);
    await db.query("update teams set logo_url = logo_url where id = $1", [id]);
    expect(await thumbOf(id)).toBe("https://x/thumb-c.webp");
  });
});
