/**
 * regenerate_stage_fixtures (audit DOM-1, migration 0034): regenerating a
 * stage is one transaction that runs as the caller, so RLS and the closed
 * season lock apply, and it can never delete a played or live result.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { as, freshDb, grantCapability, makeProfile } from "./harness";

let db: PGlite;

beforeEach(async () => {
  db = await freshDb();
});

afterEach(async () => {
  await db?.close();
});

type Rounds = {
  number: number;
  group_id: string | null;
  pairings: { home: string; away: string }[];
  bye_team: string | null;
}[];

/** Write as the service role, the way the server's maintenance paths do. */
function asService<T>(fn: (d: PGlite) => Promise<T>) {
  return as(db, { role: "service_role" }, fn);
}

/** A league stage with four teams, in the seeded season. Returns ids. */
async function setup() {
  const { rows: s } = await db.query<{ id: string }>("select id from seasons limit 1");
  const { rows: t } = await db.query<{ id: string }>("select id from teams order by name limit 4");
  const teams = t.map((r) => r.id);
  const { rows: c } = await db.query<{ id: string }>(
    `insert into competitions (season_id, code, name, slug, format)
     values ($1, 'VCC', 'Test comp', 'test-comp', 'round_robin')
     on conflict (season_id, code) do update set name = excluded.name returning id`,
    [s[0].id],
  );
  const { rows: st } = await db.query<{ id: string }>(
    "insert into stages (competition_id, name, type) values ($1, 'League', 'league') returning id",
    [c[0].id],
  );
  return { seasonId: s[0].id, competitionId: c[0].id, stageId: st[0].id, teams };
}

function rounds(teams: string[], variant = 0): Rounds {
  const [a, b, c, d] = teams;
  return variant === 0
    ? [
        { number: 1, group_id: null, pairings: [{ home: a, away: b }, { home: c, away: d }], bye_team: null },
        { number: 2, group_id: null, pairings: [{ home: a, away: c }, { home: b, away: d }], bye_team: null },
      ]
    : [
        { number: 1, group_id: null, pairings: [{ home: b, away: a }], bye_team: c },
      ];
}

function regenerate(sub: string, stageId: string, payload: Rounds) {
  return as(db, { role: "authenticated", sub }, (d) =>
    d.query("select public.regenerate_stage_fixtures($1, $2::jsonb)", [
      stageId,
      JSON.stringify(payload),
    ]),
  );
}

async function counts(stageId: string) {
  const { rows } = await db.query<{ m: number; r: number }>(
    `select (select count(*)::int from matches where stage_id = $1) as m,
            (select count(*)::int from rounds where stage_id = $1) as r`,
    [stageId],
  );
  return rows[0];
}

async function fixturesAdmin() {
  const id = await makeProfile(db, { role: "admin" });
  await grantCapability(db, id, "fixtures.manage");
  return id;
}

describe("0034 · regenerate_stage_fixtures", () => {
  it("builds rounds and matches for an admin with fixtures.manage, and replaces them on a second run", async () => {
    const { stageId, teams } = await setup();
    const admin = await fixturesAdmin();

    await regenerate(admin, stageId, rounds(teams));
    expect(await counts(stageId)).toEqual({ m: 4, r: 2 });

    // Every match belongs to a round of its stage and carries the competition.
    const { rows } = await db.query<{ ok: boolean }>(
      `select bool_and(r.number is not null and m.status = 'scheduled'
                       and m.competition_id = (select competition_id from stages where id = $1)) as ok
       from matches m join rounds r on r.id = m.round_id where m.stage_id = $1`,
      [stageId],
    );
    expect(rows[0].ok).toBe(true);

    // Second run replaces: one pairing plus a bye row.
    await regenerate(admin, stageId, rounds(teams, 1));
    expect(await counts(stageId)).toEqual({ m: 2, r: 1 });
    const { rows: bye } = await db.query<{ status: string; home_team_id: string; away_team_id: string | null }>(
      "select status, home_team_id, away_team_id from matches where stage_id = $1 and status = 'bye'",
      [stageId],
    );
    expect(bye).toEqual([{ status: "bye", home_team_id: teams[2], away_team_id: null }]);
  });

  it("refuses when a match is played, and leaves every fixture in place", async () => {
    const { stageId, teams } = await setup();
    const admin = await fixturesAdmin();
    await regenerate(admin, stageId, rounds(teams));
    await asService((d) =>
      d.query(
        `update matches set status = 'played', home_score = 2, away_score = 1
         where id = (select id from matches where stage_id = $1 limit 1)`,
        [stageId],
      ),
    );

    await expect(regenerate(admin, stageId, rounds(teams, 1))).rejects.toThrow(
      /This stage has played matches/,
    );
    expect(await counts(stageId)).toEqual({ m: 4, r: 2 });
    const { rows } = await db.query<{ n: number }>(
      "select count(*)::int as n from matches where stage_id = $1 and status = 'played'",
      [stageId],
    );
    expect(rows[0].n).toBe(1);
  });

  it("refuses when a match is live", async () => {
    const { stageId, teams } = await setup();
    const admin = await fixturesAdmin();
    await regenerate(admin, stageId, rounds(teams));
    await asService((d) =>
      d.query(
        "update matches set status = 'live' where id = (select id from matches where stage_id = $1 limit 1)",
        [stageId],
      ),
    );
    await expect(regenerate(admin, stageId, rounds(teams, 1))).rejects.toThrow(
      /This stage has played matches/,
    );
    expect((await counts(stageId)).m).toBe(4);
  });

  it("is refused for an admin without fixtures.manage, and for a manager", async () => {
    const { stageId, teams } = await setup();
    const plain = await makeProfile(db, { role: "admin" });
    const manager = await makeProfile(db, { role: "manager" });
    for (const sub of [plain, manager]) {
      await expect(regenerate(sub, stageId, rounds(teams))).rejects.toThrow(
        /Not authorized to manage fixtures/,
      );
    }
    expect(await counts(stageId)).toEqual({ m: 0, r: 0 });
  });

  it("is not callable by anon", async () => {
    const { stageId, teams } = await setup();
    await expect(
      as(db, { role: "anon" }, (d) =>
        d.query("select public.regenerate_stage_fixtures($1, $2::jsonb)", [
          stageId,
          JSON.stringify(rounds(teams)),
        ]),
      ),
    ).rejects.toThrow(/permission denied/);
  });

  it("respects the closed-season lock for the caller", async () => {
    const { stageId, teams, seasonId } = await setup();
    const admin = await fixturesAdmin();
    await regenerate(admin, stageId, rounds(teams));
    await asService((d) =>
      d.query("update seasons set status = 'completed' where id = $1", [seasonId]),
    );

    await expect(regenerate(admin, stageId, rounds(teams, 1))).rejects.toThrow(
      /Season is closed and read-only/,
    );
    expect(await counts(stageId)).toEqual({ m: 4, r: 2 });
  });

  it("a failure part-way leaves the old fixtures untouched", async () => {
    const { stageId, teams } = await setup();
    const admin = await fixturesAdmin();
    await regenerate(admin, stageId, rounds(teams));

    // Two entries claim the same home and away team: matches_distinct_teams.
    const bad: Rounds = [
      { number: 1, group_id: null, pairings: [{ home: teams[0], away: teams[0] }], bye_team: null },
    ];
    await expect(regenerate(admin, stageId, bad)).rejects.toThrow();
    expect(await counts(stageId)).toEqual({ m: 4, r: 2 });
  });
});
