import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { as, freshDb, makeProfile, timings } from "./harness";

let db: PGlite;

beforeAll(async () => {
  db = await freshDb();
  const slowest = [...timings.migrations].sort((a, b) => b.ms - a.ms).slice(0, 3);
  console.info(
    `migrated in ${Math.round(timings.totalMs)} ms ` +
      `(boot ${Math.round(timings.bootMs)} ms; slowest: ` +
      slowest.map((m) => `${m.file} ${Math.round(m.ms)} ms`).join(", ") +
      ")",
  );
});

afterAll(async () => {
  await db?.close();
});

describe("migrations", () => {
  it("apply in order, every one of them", async () => {
    const files = timings.migrations.map((m) => m.file);
    expect(files[0]).toBe("0001_schema.sql");
    expect(files).toContain("0031_chat_log.sql");
    expect(files).toEqual([...files].sort());
  });

  it("record Season 8's transfer window from the 0029 seed", async () => {
    const { rows } = await db.query<{ n: number }>(
      `select count(*)::int as n
       from roster_memberships r join seasons s on s.id = r.season_id
       where s.number = 8 and r.left_gameweek_id is not null`,
    );
    expect(rows[0].n).toBe(11);
  });
});

describe("as()", () => {
  it("lets anon read seasons", async () => {
    const n = await as(db, { role: "anon" }, async () => {
      const { rows } = await db.query<{ n: number }>("select count(*)::int as n from seasons");
      return rows[0].n;
    });
    expect(n).toBeGreaterThan(0);
  });

  it("refuses anon an insert into seasons", async () => {
    await expect(
      as(db, { role: "anon" }, () =>
        db.query("insert into seasons (number, name, slug) values (99, 'Season 99', 'season-99')"),
      ),
    ).rejects.toThrow(/permission denied|row-level security/);
  });

  it("makes is_service_role() true only as service_role", async () => {
    const read = (role: "anon" | "service_role") =>
      as(db, { role }, async () => {
        const { rows } = await db.query<{ v: boolean }>("select public.is_service_role() as v");
        return rows[0].v;
      });
    expect(await read("service_role")).toBe(true);
    expect(await read("anon")).toBe(false);
  });

  it("sets auth.uid() from sub", async () => {
    const sub = "00000000-0000-4000-8000-000000000001";
    const uid = await as(db, { role: "authenticated", sub }, async () => {
      const { rows } = await db.query<{ uid: string }>("select auth.uid() as uid");
      return rows[0].uid;
    });
    expect(uid).toBe(sub);
  });

  it("gives teams.manage to an owner and not to a manager", async () => {
    const manager = await makeProfile(db, { role: "manager" });
    const owner = await makeProfile(db, { role: "admin", isOwner: true });
    const can = (sub: string) =>
      as(db, { role: "authenticated", sub }, async () => {
        const { rows } = await db.query<{ v: boolean }>(
          "select public.has_capability('teams.manage') as v",
        );
        return rows[0].v;
      });
    expect(await can(manager)).toBe(false);
    expect(await can(owner)).toBe(true);
  });
});

describe("freshDb()", () => {
  it("returns databases that do not share rows", async () => {
    const other = await freshDb();
    try {
      await makeProfile(other, { role: "manager" });
      const count = async (d: PGlite) =>
        (await d.query<{ n: number }>("select count(*)::int as n from profiles")).rows[0].n;
      expect(await count(other)).toBe((await count(await freshDb())) + 1);
    } finally {
      await other.close();
    }
  });
});
