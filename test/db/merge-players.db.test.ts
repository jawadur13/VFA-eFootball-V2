/**
 * merge_players (audit DATA-4, migration 0037): a player merge is one
 * transaction, and it works for players with stats in a closed season.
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

const asService = <T,>(fn: (d: PGlite) => Promise<T>) => as(db, { role: "service_role" }, fn);

async function one<T>(sql: string, params: unknown[] = []) {
  const { rows } = await db.query<T>(sql, params);
  return rows;
}

/** Two players, a completed season with two matches, and the active season. */
async function world() {
  const [t] = await one<{ id: string }>("select id from teams order by name limit 1");
  const [active] = await one<{ id: string }>("select id from seasons where status = 'active' limit 1");
  const [keep] = await one<{ id: string }>(
    "insert into players (team_id, name, position) values ($1, 'Keep', 'FW') returning id", [t.id]);
  const [lose] = await one<{ id: string }>(
    "insert into players (team_id, name, position) values ($1, 'Lose', 'FW') returning id", [t.id]);
  const [old] = await one<{ id: string }>(
    `insert into seasons (number, name, slug, status) values (1, 'Old', 'old', 'upcoming') returning id`);
  const [comp] = await one<{ id: string }>(
    `insert into competitions (season_id, code, name, slug, format)
     values ($1, 'VPL', 'Old league', 'old-league', 'round_robin') returning id`, [old.id]);
  const matches = await asService(async (d) => {
    const { rows: o } = await d.query<{ id: string }>("select id from teams where id <> $1 limit 1", [t.id]);
    const { rows: st } = await d.query<{ id: string }>(
      "insert into stages (competition_id, name, type) values ($1, 'League', 'league') returning id", [comp.id]);
    const { rows } = await d.query<{ id: string }>(
      `insert into matches (competition_id, stage_id, home_team_id, away_team_id)
       values ($1, $4, $2, $3), ($1, $4, $2, $3) returning id`, [comp.id, t.id, o[0].id, st[0].id]);
    return rows.map((r) => r.id);
  });
  return { team: t.id, active: active.id, keep: keep.id, lose: lose.id, old: old.id, comp: comp.id, matches };
}

/** Close a season the way the service role would. */
const closeSeason = (id: string) =>
  asService((d) => d.query("update seasons set status = 'completed' where id = $1", [id]));

async function admin() {
  const id = await makeProfile(db, { role: "admin" });
  await grantCapability(db, id, "players.manage");
  return id;
}

const merge = (sub: string, keep: string, lose: string) =>
  as(db, { role: "authenticated", sub }, (d) => d.query("select public.merge_players($1, $2)", [keep, lose]));

describe("merge_players", () => {
  it("moves stats from a completed season, combines a shared match, deletes the loser", async () => {
    const w = await world();
    await asService((d) => d.query(
      `insert into player_match_stats (match_id, competition_id, team_id, player_id, goals, assists) values
       ($1,$3,$4,$5,1,0), ($1,$3,$4,$6,2,1), ($2,$3,$4,$6,3,0)`,
      [w.matches[0], w.matches[1], w.comp, w.team, w.keep, w.lose]));
    await asService((d) => d.query(
      `insert into roster_memberships (season_id, team_id, player_id, name, position)
       values ($1,$2,$3,'Keep','FW'), ($1,$2,$4,'Lose','FW')`, [w.active, w.team, w.keep, w.lose]));

    await asService((d) => d.query(
      "update matches set status = 'played', home_score = 1, away_score = 0, motm_player_id = $1 where id = $2",
      [w.lose, w.matches[0]]));
    await closeSeason(w.old);

    const sub = await admin();
    await merge(sub, w.keep, w.lose);

    const stats = await one<{ match_id: string; goals: number; assists: number }>(
      "select match_id, goals, assists from player_match_stats where player_id = $1 order by goals", [w.keep]);
    expect(stats.map((s) => [s.goals, s.assists])).toEqual([[3, 1], [3, 0]]);
    expect(await one("select 1 from players where id = $1", [w.lose])).toHaveLength(0);
    expect(await one("select 1 from roster_memberships where player_id = $1", [w.keep])).toHaveLength(1);
    const [m] = await one<{ motm_player_id: string }>("select motm_player_id from matches where id = $1", [w.matches[0]]);
    expect(m.motm_player_id).toBe(w.keep);
    const audit = await one("select 1 from audit_log where action = 'player.merge'");
    expect(audit).toHaveLength(1);
  });

  it("resolves duplicate season awards instead of failing", async () => {
    const w = await world();
    await db.query(
      `insert into season_awards (season_id, kind, player_id, subject_name, value)
       values ($1,'top_scorer',$2,'Keep',5), ($1,'top_scorer',$3,'Lose',4), ($1,'top_assister',$3,'Lose',2)`,
      [w.active, w.keep, w.lose]);
    const sub = await admin();
    await merge(sub, w.keep, w.lose);
    const rows = await one<{ kind: string; player_id: string }>(
      "select kind, player_id from season_awards order by kind");
    expect(rows).toEqual([
      { kind: "top_scorer", player_id: w.keep },
      { kind: "top_assister", player_id: w.keep },
    ]);
  });

  it("refuses without the capability and leaves everything intact", async () => {
    const w = await world();
    const plain = await makeProfile(db, { role: "admin" });
    await expect(merge(plain, w.keep, w.lose)).rejects.toThrow(/permission/i);
    expect(await one("select 1 from players where id = $1", [w.lose])).toHaveLength(1);
    await expect(
      as(db, { role: "anon" }, (d) => d.query("select public.merge_players($1, $2)", [w.keep, w.lose])),
    ).rejects.toThrow();
  });

  it("rolls back entirely when it fails midway", async () => {
    const w = await world();
    const sub = await admin();
    await expect(merge(sub, w.keep, w.keep)).rejects.toThrow(/same player/i);
    await expect(merge(sub, w.keep, "00000000-0000-0000-0000-000000000000")).rejects.toThrow(/not found/i);
    expect(await one("select 1 from players where id = $1", [w.keep])).toHaveLength(1);
  });

  /** Players at clubs A (the loser) and B (the keeper), plus a played old match for A. */
  async function elsewhere(keeperClub: "other" | "none") {
    const w = await world();
    const [third] = await one<{ id: string }>(
      `select id from teams where id not in (select home_team_id from matches where id = $1
         union select away_team_id from matches where id = $1) limit 1`, [w.matches[0]]);
    await asService((d) => d.query("update players set team_id = $2 where id = $1", [w.keep, keeperClub === "none" ? null : third.id]));
    return w;
  }

  for (const club of ["other", "none"] as const) {
    it(`keeps award history when the keeper is ${club === "none" ? "club-less" : "at a different club"}`, async () => {
      const w = await elsewhere(club);
      const [gw] = await one<{ id: string }>(
        `insert into gameweeks (season_id, number, start_date, deadline)
         values ($1, 99, '2026-01-01', '2026-01-08') returning id`, [w.active]);
      // The guard only lets a valid award in, so insert as the internal writer.
      await db.exec("begin");
      await db.query("select set_config('vfa.internal_write','on',true)");
      await db.query(
        `insert into player_awards (kind, gameweek_id, player_id, team_id, subject_name)
         values ('player_of_the_week', $1, $2, $3, 'Lose') `, [gw.id, w.lose, w.team]);
      await db.query(
        `insert into player_awards (kind, competition_id, player_id, team_id, subject_name)
         values ('player_of_the_tournament', $1, $2, $3, 'Lose')`, [w.comp, w.lose, w.team]);
      await db.exec("commit");

      await merge(await admin(), w.keep, w.lose);

      const rows = await one<{ player_id: string; team_id: string }>("select player_id, team_id from player_awards");
      expect(rows).toHaveLength(2);
      for (const r of rows) {
        expect(r.player_id).toBe(w.keep);
        expect(r.team_id).toBe(w.team);
      }
    });
  }

  it("moves a loser-only man of the match when the keeper is at another club", async () => {
    const w = await elsewhere("other");
    await asService((d) => d.query(
      "update matches set status = 'played', home_score = 1, away_score = 0, motm_player_id = $1 where id = $2",
      [w.lose, w.matches[0]]));
    await closeSeason(w.old);
    await merge(await admin(), w.keep, w.lose);
    const [m] = await one<{ motm_player_id: string }>("select motm_player_id from matches where id = $1", [w.matches[0]]);
    expect(m.motm_player_id).toBe(w.keep);
    expect(await one("select 1 from players where id = $1", [w.lose])).toHaveLength(0);
  });
});
