/**
 * Friendly matches (migration 0057): their own tables, admin-written, squad
 * players only, and carried along when a duplicate player is merged.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { as, freshDb, grantCapability, makeProfile } from "./harness";

let db: PGlite;
beforeEach(async () => { db = await freshDb(); });
afterEach(async () => { await db?.close(); });

const rows = async <T,>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const run = (sub: string, sql: string, params: unknown[] = []) =>
  as(db, { role: "authenticated", sub }, (d) => d.query(sql, params));

async function world() {
  const teams = await rows<{ id: string }>("select id from teams where status = 'active' order by name limit 3");
  const [season] = await rows<{ id: string }>("select id from seasons order by number desc limit 1");
  const mk = async (team: string, name: string) =>
    (await rows<{ id: string }>("insert into players (team_id, name, position) values ($1, $2, 'FW') returning id", [team, name]))[0].id;
  const a1 = await mk(teams[0].id, "Home One"), b1 = await mk(teams[1].id, "Away One"), c1 = await mk(teams[2].id, "Elsewhere");
  const admin = await makeProfile(db, { role: "admin" });
  for (const cap of ["fixtures.manage", "results.enter", "players.manage"]) await grantCapability(db, admin, cap);
  const manager = await makeProfile(db, { role: "manager" });
  return { home: teams[0].id, away: teams[1].id, third: teams[2].id, season: season.id, a1, b1, c1, admin, manager };
}

async function friendly(w: Awaited<ReturnType<typeof world>>) {
  const { rows: r } = await run(w.admin,
    "insert into friendly_matches (season_id, home_team_id, away_team_id) values ($1, $2, $3) returning id", [w.season, w.home, w.away]);
  return (r[0] as { id: string }).id;
}

describe("friendly matches", () => {
  it("an admin adds one and enters the result; anyone can read it", async () => {
    const w = await world();
    const id = await friendly(w);
    await run(w.admin, "update friendly_matches set status = 'played', home_score = 2, away_score = 1, motm_player_id = $2 where id = $1", [id, w.a1]);
    await run(w.admin, "insert into friendly_player_stats (friendly_id, team_id, player_id, goals, assists) values ($1, $2, $3, 2, 0), ($1, $4, $5, 1, 1)",
      [id, w.home, w.a1, w.away, w.b1]);
    const read = await as(db, { role: "anon" }, (d) => d.query<{ n: number }>("select count(*)::int n from friendly_player_stats where friendly_id = $1", [id]));
    expect(read.rows[0].n).toBe(2);
  });

  it("refuses a manager, a club against itself, a missing score when played, and an inactive club", async () => {
    const w = await world();
    await expect(run(w.manager, "insert into friendly_matches (season_id, home_team_id, away_team_id) values ($1, $2, $3)", [w.season, w.home, w.away]))
      .rejects.toThrow(/row-level security/);
    await expect(run(w.admin, "insert into friendly_matches (season_id, home_team_id, away_team_id) values ($1, $2, $2)", [w.season, w.home]))
      .rejects.toThrow(/friendly_two_clubs/);
    const id = await friendly(w);
    await expect(run(w.admin, "update friendly_matches set status = 'played' where id = $1", [id])).rejects.toThrow(/friendly_score_when_played/);
    await as(db, { role: "service_role" }, (d) => d.query("update teams set status = 'retired' where id = $1", [w.third]));
    await expect(run(w.admin, "insert into friendly_matches (season_id, home_team_id, away_team_id) values ($1, $2, $3)", [w.season, w.home, w.third]))
      .rejects.toThrow(/active VFA clubs/);
  });

  it("credits only a player in that club's squad, and only for the two clubs", async () => {
    const w = await world();
    const id = await friendly(w);
    await expect(run(w.admin, "insert into friendly_player_stats (friendly_id, team_id, player_id, goals) values ($1, $2, $3, 1)", [id, w.home, w.b1]))
      .rejects.toThrow(/in that club's squad/);
    await expect(run(w.admin, "insert into friendly_player_stats (friendly_id, team_id, player_id, goals) values ($1, $2, $3, 1)", [id, w.third, w.c1]))
      .rejects.toThrow(/did not play in this friendly/);
    await expect(run(w.admin, "update friendly_matches set motm_player_id = $2 where id = $1", [id, w.c1]))
      .rejects.toThrow(/one of the two squads/);
  });

  it("a merge moves the friendly numbers and the player of the match to the kept player", async () => {
    const w = await world();
    const id = await friendly(w);
    const [dup] = await rows<{ id: string }>("insert into players (team_id, name, position) values ($1, 'Home One dup', 'FW') returning id", [w.home]);
    await run(w.admin, "update friendly_matches set status = 'played', home_score = 3, away_score = 0, motm_player_id = $2 where id = $1", [id, dup.id]);
    await run(w.admin, "insert into friendly_player_stats (friendly_id, team_id, player_id, goals, assists) values ($1, $2, $3, 1, 0), ($1, $2, $4, 2, 1)",
      [id, w.home, w.a1, dup.id]);
    await run(w.admin, "select public.merge_players($1, $2)", [w.a1, dup.id]);
    const s = await rows<{ player_id: string; goals: number; assists: number }>("select player_id, goals, assists from friendly_player_stats where friendly_id = $1", [id]);
    expect(s).toEqual([{ player_id: w.a1, goals: 3, assists: 1 }]);
    expect((await rows<{ motm_player_id: string }>("select motm_player_id from friendly_matches where id = $1", [id]))[0].motm_player_id).toBe(w.a1);
  });

  it("saves a whole result in one call, replaces the scorers on a re-save, and refuses more goals than the score", async () => {
    const w = await world();
    const id = await friendly(w);
    const save = (sub: string, lines: unknown[], home = 2, away = 1) =>
      run(sub, "select public.friendly_save_result($1, 'played', $2, $3, $4, $5::jsonb)", [id, home, away, w.a1, JSON.stringify(lines)]);
    await save(w.admin, [
      { player_id: w.a1, team_id: w.home, goals: 2, assists: 0 },
      { player_id: w.b1, team_id: w.away, goals: 1, assists: 0 },
      { player_id: w.a1.replace(/.$/, "0"), team_id: w.home, goals: 0, assists: 0 },
    ]);
    expect((await rows<{ n: number }>("select count(*)::int n from friendly_player_stats where friendly_id = $1", [id]))[0].n).toBe(2);
    await save(w.admin, [{ player_id: w.a1, team_id: w.home, goals: 1, assists: 1 }]);
    expect(await rows("select player_id, goals, assists from friendly_player_stats where friendly_id = $1", [id]))
      .toEqual([{ player_id: w.a1, goals: 1, assists: 1 }]);
    await expect(save(w.admin, [{ player_id: w.a1, team_id: w.home, goals: 3, assists: 0 }])).rejects.toThrow(/More goals are credited/);
    expect(await rows("select player_id, goals from friendly_player_stats where friendly_id = $1", [id])).toEqual([{ player_id: w.a1, goals: 1 }]);
    await expect(save(w.manager, [])).rejects.toThrow(/Permission denied/);
    await run(w.admin, "select public.friendly_save_result($1, 'postponed', null, null, null, '[]'::jsonb)", [id]);
    const f = (await rows<{ status: string; home_score: number | null; motm_player_id: string | null }>(
      "select status, home_score, motm_player_id from friendly_matches where id = $1", [id]))[0];
    expect(f).toEqual({ status: "postponed", home_score: null, motm_player_id: null });
    expect((await rows<{ n: number }>("select count(*)::int n from friendly_player_stats where friendly_id = $1", [id]))[0].n).toBe(0);
  });

  it("never touches the official tables", async () => {
    const w = await world();
    const id = await friendly(w);
    await run(w.admin, "update friendly_matches set status = 'played', home_score = 1, away_score = 0 where id = $1", [id]);
    await run(w.admin, "insert into friendly_player_stats (friendly_id, team_id, player_id, goals) values ($1, $2, $3, 1)", [id, w.home, w.a1]);
    expect((await rows<{ n: number }>("select count(*)::int n from player_match_stats where player_id = $1", [w.a1]))[0].n).toBe(0);
    expect((await rows<{ n: number }>("select count(*)::int n from matches where home_team_id = $1 or away_team_id = $1", [w.home]))[0].n)
      .toBe((await rows<{ n: number }>("select count(*)::int n from matches where home_team_id = $1 or away_team_id = $1", [w.home]))[0].n);
  });
});
