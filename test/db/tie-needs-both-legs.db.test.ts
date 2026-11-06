/**
 * trg_match_resolve (audit DOM-3, migration 0036): a two-legged tie is settled
 * by two played legs. A tie marked played after one leg has no winner, and a
 * live leg's running score is not part of the aggregate.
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

function asService<T>(fn: (d: PGlite) => Promise<T>) {
  return as(db, { role: "service_role" }, fn);
}

/** A tie A v B with leg 1 (A home) and leg 2 (B home), both scheduled. */
async function tie() {
  const { rows: s } = await db.query<{ id: string }>("select id from seasons limit 1");
  const { rows: t } = await db.query<{ id: string }>("select id from teams order by name limit 2");
  const [a, b] = t.map((r) => r.id);
  const { rows: comp } = await db.query<{ id: string }>(
    `insert into competitions (season_id, code, name, slug, format)
     values ($1, 'VCC', 'Test cup', 'test-cup', 'knockout')
     on conflict (season_id, code) do update set name = excluded.name returning id`,
    [s[0].id],
  );
  const { rows: st } = await db.query<{ id: string }>(
    "insert into stages (competition_id, name, type) values ($1, 'Knockout', 'knockout') returning id",
    [comp[0].id],
  );
  const { rows: r } = await db.query<{ id: string }>(
    "insert into rounds (stage_id, number) values ($1, 1) returning id",
    [st[0].id],
  );
  const ids = await asService(async (d) => {
    const base = [comp[0].id, st[0].id, r[0].id];
    const { rows: tieRow } = await d.query<{ id: string }>(
      `insert into matches (competition_id, stage_id, round_id, home_team_id, away_team_id, is_two_legged)
       values ($1, $2, $3, $4, $5, true) returning id`,
      [...base, a, b],
    );
    const { rows: legs } = await d.query<{ id: string }>(
      `insert into matches (competition_id, stage_id, round_id, home_team_id, away_team_id, tie_id, leg)
       values ($1, $2, $3, $4, $5, $6, 1), ($1, $2, $3, $5, $4, $6, 2) returning id`,
      [...base, a, b, tieRow[0].id],
    );
    return { tie: tieRow[0].id, leg1: legs[0].id, leg2: legs[1].id, base };
  });
  return { ...ids, a, b };
}

function setLeg(id: string, status: string, home: number | null, away: number | null) {
  return asService((d) =>
    d.query("update matches set status = $2::match_status, home_score = $3, away_score = $4 where id = $1", [
      id,
      status,
      home,
      away,
    ]),
  );
}

function setTieStatus(id: string, status: string) {
  return asService((d) =>
    d.query("update matches set status = $2::match_status where id = $1", [id, status]),
  );
}

async function row(id: string) {
  const { rows } = await db.query<{
    home_score: number | null;
    away_score: number | null;
    winner_team_id: string | null;
    status: string;
  }>("select home_score, away_score, winner_team_id, status from matches where id = $1", [id]);
  return rows[0];
}

describe("0036 · a tie needs both legs played", () => {
  it("has no winner after one played leg, even when the tie is marked played", async () => {
    const { tie: id, leg1 } = await tie();
    await setLeg(leg1, "played", 3, 0);
    await setTieStatus(id, "played");

    expect(await row(id)).toMatchObject({ home_score: 3, away_score: 0, winner_team_id: null });
  });

  it("leaves a live leg out of the aggregate", async () => {
    const { tie: id, leg1, leg2 } = await tie();
    await setLeg(leg1, "played", 3, 0);
    await setTieStatus(id, "played");
    // Leg 2 is B at home, running 1-0 to B.
    await setLeg(leg2, "live", 1, 0);

    expect(await row(id)).toMatchObject({ home_score: 3, away_score: 0, winner_team_id: null });
  });

  it("settles once both legs are played, and unsettles if leg 2 is reverted", async () => {
    const { tie: id, leg1, leg2, a } = await tie();
    await setLeg(leg1, "played", 3, 0);
    await setTieStatus(id, "played");
    await setLeg(leg2, "played", 1, 0);

    expect(await row(id)).toMatchObject({ home_score: 3, away_score: 1, winner_team_id: a });

    // Re-saving the tie unchanged still works and keeps the winner.
    await setTieStatus(id, "played");
    expect((await row(id)).winner_team_id).toBe(a);

    await setLeg(leg2, "scheduled", null, null);
    expect(await row(id)).toMatchObject({ home_score: 3, away_score: 0, winner_team_id: null });
  });

  it("still resolves a level tie through its played decider (the Season 8 shape)", async () => {
    const { tie: id, leg1, leg2, a, b, base } = await tie();
    await setLeg(leg1, "played", 2, 1);
    await setLeg(leg2, "played", 1, 0); // B home: 2-2 on aggregate
    await setTieStatus(id, "played");
    expect(await row(id)).toMatchObject({ home_score: 2, away_score: 2, winner_team_id: null });

    await asService(async (d) => {
      const { rows } = await d.query<{ id: string }>(
        `insert into matches (competition_id, stage_id, round_id, home_team_id, away_team_id,
                              status, home_score, away_score)
         values ($1, $2, $3, $4, $5, 'played', 4, 6) returning id`,
        [...base, a, b],
      );
      await d.query("update matches set decider_match_id = $2 where id = $1", [id, rows[0].id]);
    });

    expect((await row(id)).winner_team_id).toBe(b);
  });
});
