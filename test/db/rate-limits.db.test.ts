/**
 * The shared rate limit (plan Task 4.1, migration 0044, audit SEC-4c).
 *
 * `hit_rate_limit` is one atomic upsert: every instance of the chat route
 * counts in the same row, so the limit is a wall rather than one speed bump per
 * serverless instance. The table behind it is not readable or writable by
 * anybody but the function, and only the service role may call the function.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { as, freshDb } from "./harness";

let db: PGlite;

beforeEach(async () => {
  db = await freshDb();
});

afterEach(async () => {
  await db?.close();
});

const hit = (d: PGlite, key: string, limit: number, seconds: number) =>
  d
    .query<{ ok: boolean }>("select public.hit_rate_limit($1, $2, $3) as ok", [
      key,
      limit,
      seconds,
    ])
    .then((r) => r.rows[0].ok);

describe("hit_rate_limit", () => {
  it("allows up to the limit and refuses after", async () => {
    const results = await as(db, { role: "service_role" }, async (d) => {
      const out: boolean[] = [];
      for (let i = 0; i < 4; i++) out.push(await hit(d, "chat:1.2.3.4", 3, 300));
      return out;
    });
    expect(results).toEqual([true, true, true, false]);
  });

  it("counts keys separately", async () => {
    await as(db, { role: "service_role" }, async (d) => {
      expect(await hit(d, "a", 1, 300)).toBe(true);
      expect(await hit(d, "a", 1, 300)).toBe(false);
      expect(await hit(d, "b", 1, 300)).toBe(true);
    });
  });

  it("keeps one row per key and window, counting every hit", async () => {
    await as(db, { role: "service_role" }, async (d) => {
      for (let i = 0; i < 5; i++) await hit(d, "k", 2, 300);
    });
    const { rows } = await db.query<{ count: number }>(
      "select count from rate_limits where key = 'k'",
    );
    expect(rows).toEqual([{ count: 5 }]);
  });

  it("starts a new window once the old one is over", async () => {
    // A window that began a day ago, already over its limit.
    await db.query(
      `insert into rate_limits (key, window_start, count, expires_at)
       values ('k', now() - interval '1 day', 99, now() - interval '1 day' + interval '5 minutes')`,
    );
    expect(await as(db, { role: "service_role" }, (d) => hit(d, "k", 1, 300))).toBe(true);
  });

  it("aligns a daily window to midnight in Dhaka", async () => {
    await as(db, { role: "service_role" }, (d) => hit(d, "day", 10, 86_400));
    const { rows } = await db.query<{ local: string }>(
      "select to_char(window_start at time zone 'Asia/Dhaka', 'HH24:MI') as local from rate_limits where key = 'day'",
    );
    expect(rows[0].local).toBe("00:00");
  });

  it("rejects nonsense arguments", async () => {
    await expect(as(db, { role: "service_role" }, (d) => hit(d, "k", 1, 0))).rejects.toThrow();
    await expect(as(db, { role: "service_role" }, (d) => hit(d, "", 1, 60))).rejects.toThrow();
  });
});

describe("nobody but the function touches the table", () => {
  for (const role of ["anon", "authenticated"] as const) {
    it(`${role} cannot read rate_limits`, async () => {
      await expect(
        as(db, { role }, (d) => d.query("select * from rate_limits")),
      ).rejects.toThrow(/permission denied/);
    });

    it(`${role} cannot write rate_limits`, async () => {
      await expect(
        as(db, { role }, (d) =>
          d.query("insert into rate_limits (key, window_start, count, expires_at) values ('x', now(), 0, now())"),
        ),
      ).rejects.toThrow(/permission denied/);
    });

    it(`${role} cannot call hit_rate_limit`, async () => {
      await expect(as(db, { role }, (d) => hit(d, "x", 1, 60))).rejects.toThrow(
        /permission denied/,
      );
    });
  }

  it("RLS is on", async () => {
    const { rows } = await db.query<{ rls: boolean }>(
      "select relrowsecurity as rls from pg_class where oid = 'public.rate_limits'::regclass",
    );
    expect(rows[0].rls).toBe(true);
  });
});
