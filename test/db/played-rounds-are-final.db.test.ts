/**
 * trg_match_advance (audit DOM-2, migration 0035): once the next round is
 * played (or live), correcting the result that fed it must not silently swap
 * the club inside that played match. The correction is refused instead, and
 * the played match keeps the club that actually played it.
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

const REFUSAL = /The next round has already been played\. Revert that result first, then change this one\./;

function asService<T>(fn: (d: PGlite) => Promise<T>) {
  return as(db, { role: "service_role" }, fn);
}

/**
 * A knockout stage: QF (A v B) feeding the SF's home slot, SF (TBD v C).
 * Returns ids and the three teams.
 */
async function bracket() {
  const { rows: s } = await db.query<{ id: string }>("select id from seasons limit 1");
  const { rows: t } = await db.query<{ id: string }>("select id from teams order by name limit 3");
  const [a, b, c] = t.map((r) => r.id);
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
    "insert into rounds (stage_id, number) values ($1, 1), ($1, 2) returning id",
    [st[0].id],
  );
  const ids = await asService(async (d) => {
    const { rows: sf } = await d.query<{ id: string }>(
      `insert into matches (competition_id, stage_id, round_id, home_team_id, away_team_id)
       values ($1, $2, $3, null, $4) returning id`,
      [comp[0].id, st[0].id, r[1].id, c],
    );
    const { rows: qf } = await d.query<{ id: string }>(
      `insert into matches (competition_id, stage_id, round_id, home_team_id, away_team_id,
                            next_match_id, next_slot)
       values ($1, $2, $3, $4, $5, $6, 'home') returning id`,
      [comp[0].id, st[0].id, r[0].id, a, b, sf[0].id],
    );
    return { qf: qf[0].id, sf: sf[0].id };
  });
  return { ...ids, a, b, c };
}

async function row(id: string) {
  const { rows } = await db.query<{
    home_team_id: string | null;
    away_team_id: string | null;
    winner_team_id: string | null;
    status: string;
  }>("select home_team_id, away_team_id, winner_team_id, status from matches where id = $1", [id]);
  return rows[0];
}

function setResult(id: string, status: string, home: number | null, away: number | null) {
  return asService((d) =>
    d.query("update matches set status = $2::match_status, home_score = $3, away_score = $4 where id = $1", [
      id,
      status,
      home,
      away,
    ]),
  );
}

describe("0035 · a played next round is final", () => {
  it("still advances the winner into an unplayed next round, and retracts it on a correction", async () => {
    const { qf, sf, a, b } = await bracket();
    await setResult(qf, "played", 2, 0);
    expect((await row(sf)).home_team_id).toBe(a);

    // SF not played yet: the correction is allowed and the SF follows it.
    await setResult(qf, "played", 0, 2);
    expect((await row(sf)).home_team_id).toBe(b);
  });

  it("refuses to change the winner when the next round is played, and the SF keeps A", async () => {
    const { qf, sf, a, b, c } = await bracket();
    await setResult(qf, "played", 2, 0);
    await setResult(sf, "played", 2, 1);
    expect(await row(sf)).toMatchObject({ home_team_id: a, away_team_id: c, winner_team_id: a });

    await expect(setResult(qf, "played", 0, 2)).rejects.toThrow(REFUSAL);

    expect(await row(sf)).toMatchObject({ home_team_id: a, winner_team_id: a, status: "played" });
    expect(await row(qf)).toMatchObject({ winner_team_id: a });
    void b;
  });

  it("refuses to revert the result (winner cleared) under a played next round", async () => {
    const { qf, sf, a } = await bracket();
    await setResult(qf, "played", 2, 0);
    await setResult(sf, "played", 2, 1);

    await expect(setResult(qf, "scheduled", null, null)).rejects.toThrow(REFUSAL);
    expect((await row(sf)).home_team_id).toBe(a);
  });

  it("treats a live next round the same as a played one", async () => {
    const { qf, sf, a } = await bracket();
    await setResult(qf, "played", 2, 0);
    await setResult(sf, "live", null, null);

    await expect(setResult(qf, "played", 0, 1)).rejects.toThrow(REFUSAL);
    expect((await row(sf)).home_team_id).toBe(a);
  });

  it("lets an unchanged result be saved again under a played next round", async () => {
    const { qf, sf, a } = await bracket();
    await setResult(qf, "played", 2, 0);
    await setResult(sf, "played", 2, 1);

    // Same winner, different score: nothing downstream changes.
    await setResult(qf, "played", 3, 0);
    expect(await row(qf)).toMatchObject({ winner_team_id: a });
    expect((await row(sf)).home_team_id).toBe(a);
  });

  it("allows the correction once the next round has been reverted first", async () => {
    const { qf, sf, b } = await bracket();
    await setResult(qf, "played", 2, 0);
    await setResult(sf, "played", 2, 1);

    await setResult(sf, "scheduled", null, null);
    await setResult(qf, "played", 0, 2);
    expect((await row(sf)).home_team_id).toBe(b);
  });

  it("refuses when the next round is a two-legged tie with a leg already played", async () => {
    const { qf, sf, a, b, c } = await bracket();
    // Make the SF a tie, with two unscored legs carrying its clubs.
    const legs = await asService(async (d) => {
      await d.query("update matches set is_two_legged = true where id = $1", [sf]);
      const { rows } = await d.query<{ id: string }>(
        `insert into matches (competition_id, stage_id, round_id, home_team_id, away_team_id, tie_id, leg)
         select competition_id, stage_id, round_id, null::uuid, $2::uuid, id, 1 from matches where id = $1
         union all
         select competition_id, stage_id, round_id, $2::uuid, null::uuid, id, 2 from matches where id = $1
         returning id`,
        [sf, c],
      );
      return rows.map((r) => r.id);
    });
    await setResult(qf, "played", 2, 0);
    expect((await row(sf)).home_team_id).toBe(a);
    expect(await row(legs[0])).toMatchObject({ home_team_id: a, away_team_id: c });

    // Leg 1 is played; the tie itself is still scheduled.
    await setResult(legs[0], "played", 2, 1);
    expect((await row(sf)).status).toBe("scheduled");

    await expect(setResult(qf, "played", 0, 2)).rejects.toThrow(REFUSAL);
    expect((await row(sf)).home_team_id).toBe(a);
    expect(await row(legs[1])).toMatchObject({ home_team_id: c, away_team_id: a });
    void b;
  });

  it("does not refuse linking a played match to a played next round that already holds its winner", async () => {
    // The Season 8 shape: the admin placed the club by hand and the SF was
    // played before the bracket was wired up.
    const { qf, sf, a } = await bracket();
    await asService((d) => d.query("update matches set next_match_id = null, next_slot = null where id = $1", [qf]));
    await setResult(qf, "played", 2, 0);
    await asService((d) => d.query("update matches set home_team_id = $2 where id = $1", [sf, a]));
    await setResult(sf, "played", 2, 1);

    await asService((d) =>
      d.query("update matches set next_match_id = $2, next_slot = 'home' where id = $1", [qf, sf]),
    );
    expect(await row(sf)).toMatchObject({ home_team_id: a, status: "played" });
  });
});
