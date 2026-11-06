/**
 * Standings correctness (audit DATA-6, DATA-8, DOM-13; migration 0039):
 *
 *   * every participant has a row, so a club with nothing played shows 0 —
 *     and a points deduction on it is not lost;
 *   * a rebuild of one stage is serialised on an advisory lock, so two result
 *     saves in the same stage cannot collide on the unique index;
 *   * only a change that can move the table rebuilds it — setting a Gameweek
 *     on a played match does not.
 *
 * And the line production depends on: a stage where every club has played
 * comes out of the new rebuild exactly as it was.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import {
  applyMigration,
  as,
  freshDb,
  grantCapability,
  makeProfile,
  migratedThrough,
} from "./harness";

let db: PGlite;

beforeEach(async () => {
  db = await freshDb();
});

afterEach(async () => {
  await db?.close();
});

type Standing = {
  id: string;
  team_id: string;
  group_id: string | null;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goals_for: number;
  goals_against: number;
  points: number;
  adjustment: number;
  total_points: number;
  rank: number | null;
};

async function q<T>(d: PGlite, sql: string, params: unknown[] = []) {
  const { rows } = await d.query<T>(sql, params);
  return rows;
}

/**
 * An upcoming season of its own with one competition and `n` new clubs in it,
 * so nothing a data migration seeded can leak into the table.
 */
async function competition(d: PGlite, n = 4) {
  const tag = randomUUID().slice(0, 8);
  const [season] = await q<{ id: string }>(
    d,
    `insert into seasons (number, name, slug, status)
     values ((select coalesce(max(number), 0) + 1 from seasons), $1, $1, 'upcoming') returning id`,
    [`probe-${tag}`],
  );
  const [comp] = await q<{ id: string }>(
    d,
    `insert into competitions (season_id, code, name, slug, format)
     values ($1, 'VPL', 'Probe league', $2, 'round_robin') returning id`,
    [season.id, `probe-${tag}`],
  );
  const teams: string[] = [];
  for (const name of ["Alpha", "Bravo", "Charlie", "Delta", "Echo", "Foxtrot"].slice(0, n)) {
    const [t] = await q<{ id: string }>(
      d,
      "insert into teams (name, short_name, slug) values ($1, $2, $1) returning id",
      [`${name} ${tag}`, name.slice(0, 3).toUpperCase()],
    );
    teams.push(t.id);
    await d.query("insert into competition_teams (competition_id, team_id) values ($1, $2)", [
      comp.id,
      t.id,
    ]);
  }
  return { season: season.id, competition: comp.id, teams };
}

async function stage(d: PGlite, competitionId: string, type: "league" | "group") {
  const [s] = await q<{ id: string }>(
    d,
    "insert into stages (competition_id, name, type) values ($1, $2, $3::stage_type) returning id",
    [competitionId, type === "league" ? "League" : "Groups", type],
  );
  return s.id;
}

/** A match written by the server, played if a score is given. */
async function match(
  d: PGlite,
  w: { competition: string },
  stageId: string,
  home: string,
  away: string,
  score: [number, number] | null,
  groupId: string | null = null,
) {
  return as(d, { role: "service_role" }, async (t) => {
    const [m] = await q<{ id: string }>(
      t,
      `insert into matches (competition_id, stage_id, group_id, home_team_id, away_team_id)
       values ($1, $2, $3, $4, $5) returning id`,
      [w.competition, stageId, groupId, home, away],
    );
    if (score) {
      await t.query(
        "update matches set status = 'played', home_score = $2, away_score = $3 where id = $1",
        [m.id, score[0], score[1]],
      );
    }
    return m.id;
  });
}

function table(d: PGlite, stageId: string) {
  return q<Standing>(
    d,
    `select id, team_id, group_id, played, won, drawn, lost, goals_for, goals_against,
            points, adjustment, total_points, rank
     from standings where stage_id = $1 order by group_id nulls first, rank`,
    [stageId],
  );
}

describe("every participant has a row", () => {
  it("a club with nothing played shows a row with 0 points", async () => {
    const w = await competition(db);
    const [a, b, c, d] = w.teams;
    const s = await stage(db, w.competition, "league");
    await match(db, w, s, a, b, [2, 1]);

    const rows = await table(db, s);
    expect(rows).toHaveLength(4);
    const byTeam = new Map(rows.map((r) => [r.team_id, r]));
    expect(byTeam.get(a)).toMatchObject({ played: 1, points: 3, rank: 1 });
    expect(byTeam.get(c)).toMatchObject({ played: 0, won: 0, points: 0, total_points: 0 });
    expect(byTeam.get(d)).toMatchObject({ played: 0, won: 0, points: 0, total_points: 0 });
    // Ranked like everyone else: level on everything, then by name.
    expect(rows.map((r) => r.rank)).toEqual([1, 2, 3, 4]);
    expect(rows.map((r) => r.team_id)).toEqual([a, c, d, b]);
  });

  it("a fixture list with no results yet is already a table of zeros", async () => {
    const w = await competition(db);
    const [a, b] = w.teams;
    const s = await stage(db, w.competition, "league");
    await match(db, w, s, a, b, null);

    const rows = await table(db, s);
    expect(rows).toHaveLength(4);
    expect(rows.every((r) => r.played === 0 && r.points === 0)).toBe(true);
  });

  it("a -3 adjustment on a club with nothing played shows -3", async () => {
    const w = await competition(db);
    const d4 = w.teams[3];
    const s = await stage(db, w.competition, "league");

    // Before any fixture exists, so no rebuild has ever run for this stage.
    await db.query(
      `insert into standings_adjustments (stage_id, team_id, points, reason)
       values ($1, $2, -3, 'Ineligible player')`,
      [s, d4],
    );

    const rows = await table(db, s);
    const docked = rows.find((r) => r.team_id === d4);
    expect(docked).toMatchObject({ played: 0, points: 0, adjustment: -3, total_points: -3 });
    expect(docked?.rank).toBe(4);
  });

  it("a group stage seeds every club in each group, with its group", async () => {
    const w = await competition(db, 6);
    const [a, b, c, d, e, f] = w.teams;
    const s = await stage(db, w.competition, "group");
    const [g1] = await q<{ id: string }>(
      db,
      "insert into groups (stage_id, name, \"order\") values ($1, 'A', 1) returning id",
      [s],
    );
    const [g2] = await q<{ id: string }>(
      db,
      "insert into groups (stage_id, name, \"order\") values ($1, 'B', 2) returning id",
      [s],
    );
    for (const t of [a, b, c]) {
      await db.query("insert into group_teams (group_id, team_id) values ($1, $2)", [g1.id, t]);
    }
    for (const t of [d, e, f]) {
      await db.query("insert into group_teams (group_id, team_id) values ($1, $2)", [g2.id, t]);
    }
    await match(db, w, s, a, b, [1, 0], g1.id);

    const rows = await table(db, s);
    expect(rows).toHaveLength(6);
    const groupOf = new Map(rows.map((r) => [r.team_id, r.group_id]));
    expect([a, b, c].map((t) => groupOf.get(t))).toEqual([g1.id, g1.id, g1.id]);
    expect([d, e, f].map((t) => groupOf.get(t))).toEqual([g2.id, g2.id, g2.id]);
    expect(rows.filter((r) => r.group_id === g2.id).map((r) => r.rank)).toEqual([1, 2, 3]);
  });

  it("a group-stage adjustment naming no group, or the wrong one, never gives a club a second row", async () => {
    const w = await competition(db, 4);
    const [a, b, c, d] = w.teams;
    const s = await stage(db, w.competition, "group");
    const [g1] = await q<{ id: string }>(
      db,
      "insert into groups (stage_id, name, \"order\") values ($1, 'A', 1) returning id",
      [s],
    );
    const [g2] = await q<{ id: string }>(
      db,
      "insert into groups (stage_id, name, \"order\") values ($1, 'B', 2) returning id",
      [s],
    );
    for (const t of [a, b]) {
      await db.query("insert into group_teams (group_id, team_id) values ($1, $2)", [g1.id, t]);
    }
    for (const t of [c, d]) {
      await db.query("insert into group_teams (group_id, team_id) values ($1, $2)", [g2.id, t]);
    }
    // d has played nothing; one adjustment with no group, one in a group it is not in.
    await db.query(
      `insert into standings_adjustments (stage_id, group_id, team_id, points, reason)
       values ($1, null, $2, -3, 'No group'), ($1, $3, $2, -1, 'Wrong group')`,
      [s, d, g1.id],
    );
    await match(db, w, s, a, b, [1, 0], g1.id);

    const rows = await table(db, s);
    expect(rows).toHaveLength(4);
    expect(rows.filter((r) => r.team_id === d).map((r) => r.group_id)).toEqual([g2.id]);
    expect(rows.filter((r) => r.group_id === null)).toEqual([]);
  });

  it("an admin entering a result still rebuilds the table (the trigger is not blocked by 0033's revoke)", async () => {
    const w = await competition(db);
    const [a, b] = w.teams;
    const s = await stage(db, w.competition, "league");
    const m = await match(db, w, s, a, b, null);
    const admin = await makeProfile(db, { role: "admin" });
    await grantCapability(db, admin, "results.enter");

    await as(db, { role: "authenticated", sub: admin }, (t) =>
      t.query("update matches set status = 'played', home_score = 0, away_score = 3 where id = $1", [
        m,
      ]),
    );

    const rows = await table(db, s);
    expect(rows.find((r) => r.team_id === b)).toMatchObject({ played: 1, points: 3, rank: 1 });
  });
});

describe("rebuilds", () => {
  it("setting a Gameweek on a played match does not rebuild the table", async () => {
    const w = await competition(db);
    const [a, b] = w.teams;
    const s = await stage(db, w.competition, "league");
    const m = await match(db, w, s, a, b, [1, 1]);
    const [gw] = await q<{ id: string }>(
      db,
      `insert into gameweeks (season_id, number, start_date, deadline)
       values ($1, 1, '2026-01-01', '2026-01-08') returning id`,
      [w.season],
    );

    // A rebuild deletes and re-inserts every row, so the ids are its trace.
    const before = (await table(db, s)).map((r) => r.id).sort();
    await as(db, { role: "service_role" }, (t) =>
      t.query("update matches set gameweek_id = $2 where id = $1", [m, gw.id]),
    );
    const after = (await table(db, s)).map((r) => r.id).sort();
    expect(after).toEqual(before);
  });

  it("changing the score does rebuild it", async () => {
    const w = await competition(db);
    const [a, b] = w.teams;
    const s = await stage(db, w.competition, "league");
    const m = await match(db, w, s, a, b, [1, 1]);

    await as(db, { role: "service_role" }, (t) =>
      t.query("update matches set home_score = 2 where id = $1", [m]),
    );
    const rows = await table(db, s);
    expect(rows.find((r) => r.team_id === a)).toMatchObject({ points: 3, rank: 1 });
  });

  it("a rebuild and a re-rank each hold the stage's advisory lock until the transaction ends", async () => {
    const w = await competition(db);
    const s = await stage(db, w.competition, "league");

    for (const fn of ["recompute_stage_standings", "rank_stage_standings"]) {
      await db.exec("begin");
      try {
        await db.query(`select public.${fn}($1)`, [s]);
        const [held] = await q<{ n: number }>(
          db,
          `select count(*)::int as n from pg_locks
           where locktype = 'advisory' and pid = pg_backend_pid()
             and objid = (hashtext($1::text)::bigint & 4294967295)::oid`,
          [s],
        );
        expect(held.n, fn).toBe(1);
      } finally {
        await db.exec("rollback");
      }
    }
  });
});

describe("production tables do not move", () => {
  /*
    The database as production has it (every migration up to 0038), a league
    and a group stage where every club has played, a deduction, a tie broken
    by head-to-head and one left to an admin. Record the rows, apply 0039,
    force a rebuild, and nothing may differ but the row ids.
  */
  it("a stage where every club has played rebuilds to the same rows", async () => {
    const old = await migratedThrough("0038_transfers_keep_history.sql");
    try {
      const w = await competition(old, 6);
      const [a, b, c, d, e, f] = w.teams;

      const league = await stage(old, w.competition, "league");
      // a and b level on points, GD and GF; a won the meeting.
      await match(old, w, league, a, b, [1, 0]);
      await match(old, w, league, b, c, [2, 0]);
      await match(old, w, league, c, a, [1, 0]);
      await match(old, w, league, d, e, [0, 0]);
      await match(old, w, league, e, f, [3, 3]);
      await match(old, w, league, f, d, [1, 2]);
      await old.query(
        `insert into standings_adjustments (stage_id, team_id, points, reason)
         values ($1, $2, -1, 'Late kick-off')`,
        [league, e],
      );

      const groups = await stage(old, w.competition, "group");
      const [g1] = await q<{ id: string }>(
        old,
        "insert into groups (stage_id, name) values ($1, 'A') returning id",
        [groups],
      );
      for (const t of [a, b, c, d]) {
        await old.query("insert into group_teams (group_id, team_id) values ($1, $2)", [g1.id, t]);
      }
      // a and d exactly level, head-to-head drawn: an admin decides.
      await match(old, w, groups, a, d, [1, 1], g1.id);
      await match(old, w, groups, b, c, [0, 2], g1.id);
      await match(old, w, groups, a, b, [2, 0], g1.id);
      await match(old, w, groups, d, c, [2, 0], g1.id);
      await old.query(
        "insert into standings_overrides (stage_id, group_id, team_id, position) values ($1, $2, $3, 1), ($1, $2, $4, 2)",
        [groups, g1.id, d, a],
      );

      // Everything but the row id, which every rebuild replaces.
      const strip = (rows: Standing[]) =>
        rows
          .map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => k !== "id")) as Omit<Standing, "id">)
          .sort((x, y) =>
          `${x.group_id}|${x.rank}`.localeCompare(`${y.group_id}|${y.rank}`),
        );
      const beforeLeague = strip(await table(old, league));
      const beforeGroups = strip(await table(old, groups));
      expect(beforeLeague).toHaveLength(6);
      expect(beforeGroups).toHaveLength(4);
      expect(beforeGroups[0].team_id).toBe(d);

      await applyMigration(old, "0039_standings_correctness.sql");
      await old.query("select public.recompute_stage_standings($1)", [league]);
      await old.query("select public.recompute_stage_standings($1)", [groups]);

      expect(strip(await table(old, league))).toEqual(beforeLeague);
      expect(strip(await table(old, groups))).toEqual(beforeGroups);
    } finally {
      await old.close();
    }
  });
});
