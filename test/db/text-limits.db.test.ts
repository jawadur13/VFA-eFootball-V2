/**
 * Migrations 0047 (bio length CHECKs, NOT VALID) and 0048 (no SVG in the media
 * bucket), plan Task 5.2 / SEC-10 / L2. Nothing may rewrite or reject rows
 * that already exist.
 */
import { afterEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { applyMigration, makeProfile, migratedThrough } from "./harness";

let db: PGlite;
afterEach(async () => {
  await db?.close();
});

const long = "x".repeat(1500);

describe("0047 text limits", () => {
  it("keeps an existing long bio, rejects a new one", async () => {
    db = await migratedThrough("0046_chat_log_privacy.sql");
    const profile = await makeProfile(db, { role: "manager" });
    await db.query("update managers set bio = $1 where profile_id = $2", [long, profile]);
    await db.query(
      "insert into teams (name, short_name, slug, bio) values ('Old', 'OLD', 'old', $1)",
      [long],
    );

    await applyMigration(db, "0047_text_limits.sql");

    const kept = await db.query<{ n: number }>(
      "select char_length(bio)::int n from managers where profile_id = $1",
      [profile],
    );
    expect(kept.rows[0].n).toBe(1500);

    await expect(
      db.query("update managers set bio = $1 where profile_id = $2", [long, profile]),
    ).rejects.toThrow(/managers_bio_length/);
    await expect(
      db.query("insert into teams (name, short_name, slug, bio) values ('N', 'N', 'n', $1)", [long]),
    ).rejects.toThrow(/teams_bio_length/);
    await db.query("update managers set bio = 'short' where profile_id = $1", [profile]);

    const { rows } = await db.query<{ convalidated: boolean }>(
      "select convalidated from pg_constraint where conname in ('teams_bio_length','managers_bio_length')",
    );
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.convalidated === false)).toBe(true);
  });
});

describe("0048 media bucket", () => {
  it("no longer allows SVG", async () => {
    db = await migratedThrough("0047_text_limits.sql");
    await applyMigration(db, "0048_media_bucket_no_svg.sql");
    const { rows } = await db.query<{ allowed_mime_types: string[] }>(
      "select allowed_mime_types from storage.buckets where id = 'media'",
    );
    expect(rows[0].allowed_mime_types).not.toContain("image/svg+xml");
    expect(rows[0].allowed_mime_types).toContain("image/png");
  });
});
