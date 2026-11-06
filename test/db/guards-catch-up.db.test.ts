/**
 * Guards catch up (audit DATA-9, DATA-10, DATA-14; migration 0040):
 *
 *   * the matches column guard knows the columns added after it was written:
 *     who won a shootout is a result, a supermatch link and a leg are fixture;
 *   * the man-of-the-match rule that a match not played has none still holds
 *     for an internal write;
 *   * an award keeps the club it was given with, and a player with an award
 *     cannot be deleted out from under it.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { as, freshDb, grantCapability, makeProfile } from "./harness";

let db: PGlite;

beforeEach(async () => {
  db = await freshDb();
});

afterEach(async () => {
  await db?.close();
});

async function q<T>(sql: string, params: unknown[] = []) {
  const { rows } = await db.query<T>(sql, params);
  return rows;
}

const svc = (sql: string, params: unknown[] = []) =>
  as(db, { role: "service_role" }, (d) => d.query(sql, params));

/** An admin holding exactly these capabilities. */
async function admin(...caps: string[]) {
  const id = await makeProfile(db, { role: "admin" });
  for (const c of caps) await grantCapability(db, id, c);
  return id;
}

const asAdmin = (sub: string, sql: string, params: unknown[] = []) =>
  as(db, { role: "authenticated", sub }, (d) => d.query(sql, params));

/**
 * An upcoming season of its own: one knockout competition with clubs A, B
 * and C, a Gameweek, a played match A v B level after extra time with a
 * shootout, and a player P at A.
 */
async function world() {
  const tag = randomUUID().slice(0, 8);
  const [season] = await q<{ id: string }>(
    `insert into seasons (number, name, slug, status)
     values ((select coalesce(max(number), 0) + 1 from seasons), $1, $1, 'upcoming') returning id`,
    [`probe-${tag}`],
  );
  const [comp] = await q<{ id: string }>(
    `insert into competitions (season_id, code, name, slug, format)
     values ($1, 'VCC', 'Probe cup', $2, 'knockout') returning id`,
    [season.id, `probe-${tag}`],
  );
  const [stage] = await q<{ id: string }>(
    "insert into stages (competition_id, name, type) values ($1, 'Knockout', 'knockout') returning id",
    [comp.id],
  );
  const [gw] = await q<{ id: string }>(
    `insert into gameweeks (season_id, number, start_date, deadline)
     values ($1, 1, '2026-01-01', '2026-01-08') returning id`,
    [season.id],
  );
  const teams: string[] = [];
  for (const name of ["Alpha", "Bravo", "Charlie"]) {
    const [t] = await q<{ id: string }>(
      "insert into teams (name, short_name, slug) values ($1, $2, $1) returning id",
      [`${name} ${tag}`, name.slice(0, 3).toUpperCase()],
    );
    teams.push(t.id);
    await db.query("insert into competition_teams (competition_id, team_id) values ($1, $2)", [
      comp.id,
      t.id,
    ]);
  }
  const [a, b, c] = teams;
  // The column guard admits the server role, the way the data migrations write.
  const {
    rows: [m],
  } = await as(db, { role: "service_role" }, (d) =>
    d.query<{ id: string }>(
      `insert into matches (competition_id, stage_id, gameweek_id, home_team_id, away_team_id)
       values ($1, $2, $3, $4, $5) returning id`,
      [comp.id, stage.id, gw.id, a, b],
    ),
  );
  await svc(
    `update matches set status = 'played', home_score = 1, away_score = 1,
                        extra_time = true, penalties = true where id = $1`,
    [m.id],
  );
  const [p] = await q<{ id: string }>(
    "insert into players (team_id, name, position) values ($1, 'Probe Player', 'FW') returning id",
    [a],
  );
  await db.query(
    `insert into roster_memberships (season_id, team_id, player_id, name, position)
     values ($1, $2, $3, 'Probe Player', 'FW')`,
    [season.id, a, p.id],
  );
  return { season: season.id, comp: comp.id, stage: stage.id, gw: gw.id, a, b, c, match: m.id, player: p.id };
}

type World = Awaited<ReturnType<typeof world>>;

/** A second match in the stage, for a supermatch or a leg to point at. */
async function another(w: World) {
  const { rows } = await as(db, { role: "service_role" }, (d) =>
    d.query<{ id: string }>(
      `insert into matches (competition_id, stage_id, home_team_id, away_team_id)
       values ($1, $2, $3, $4) returning id`,
      [w.comp, w.stage, w.b, w.a],
    ),
  );
  return rows[0].id;
}

const RESULTS = /You do not have permission to enter results/;
const FIXTURES = /You do not have permission to change fixtures/;

describe("the matches column guard knows the newer columns", () => {
  it("a gameweeks.manage admin cannot name who won the shootout", async () => {
    const w = await world();
    const sub = await admin("gameweeks.manage");
    await expect(
      asAdmin(sub, "update matches set penalty_winner_team_id = $2 where id = $1", [w.match, w.a]),
    ).rejects.toThrow(RESULTS);
  });

  it("a fixtures.manage admin cannot either: it is a result", async () => {
    const w = await world();
    const sub = await admin("fixtures.manage");
    await expect(
      asAdmin(sub, "update matches set penalty_winner_team_id = $2 where id = $1", [w.match, w.a]),
    ).rejects.toThrow(RESULTS);
  });

  it("a results.enter admin can", async () => {
    const w = await world();
    const sub = await admin("results.enter");
    await asAdmin(sub, "update matches set penalty_winner_team_id = $2 where id = $1", [w.match, w.a]);
    const [row] = await q<{ penalty_winner_team_id: string; winner_team_id: string }>(
      "select penalty_winner_team_id, winner_team_id from matches where id = $1",
      [w.match],
    );
    expect(row).toEqual({ penalty_winner_team_id: w.a, winner_team_id: w.a });
  });

  it("a gameweeks.manage admin cannot link a supermatch", async () => {
    const w = await world();
    const decider = await another(w);
    const sub = await admin("gameweeks.manage");
    await expect(
      asAdmin(sub, "update matches set decider_match_id = $2 where id = $1", [w.match, decider]),
    ).rejects.toThrow(FIXTURES);
  });

  it("a results.enter admin cannot link a supermatch", async () => {
    const w = await world();
    const decider = await another(w);
    const sub = await admin("results.enter");
    await expect(
      asAdmin(sub, "update matches set decider_match_id = $2 where id = $1", [w.match, decider]),
    ).rejects.toThrow(FIXTURES);
  });

  it("a fixtures.manage admin can, which is what Add supermatch needs", async () => {
    const w = await world();
    const decider = await another(w);
    const sub = await admin("fixtures.manage");
    await asAdmin(sub, "update matches set decider_match_id = $2 where id = $1", [w.match, decider]);
    const [row] = await q<{ decider_match_id: string }>(
      "select decider_match_id from matches where id = $1",
      [w.match],
    );
    expect(row.decider_match_id).toBe(decider);
  });

  it("a gameweeks.manage admin cannot make a match a leg of a tie", async () => {
    const w = await world();
    const tie = await another(w);
    const sub = await admin("gameweeks.manage");
    await expect(
      asAdmin(sub, "update matches set tie_id = $2, leg = 1 where id = $1", [w.match, tie]),
    ).rejects.toThrow(FIXTURES);
  });

  it("a fixture created with a shootout winner on it is a result", async () => {
    const w = await world();
    const sub = await admin("fixtures.manage");
    await expect(
      asAdmin(
        sub,
        `insert into matches (competition_id, stage_id, home_team_id, away_team_id,
                              penalties, penalty_winner_team_id)
         values ($1, $2, $3, $4, true, $3)`,
        [w.comp, w.stage, w.a, w.b],
      ),
    ).rejects.toThrow(RESULTS);
  });
});

describe("man of the match", () => {
  it("an unrelated update after the pick's transfer does not re-judge it (already true since 0038)", async () => {
    const w = await world();
    await svc("update matches set motm_player_id = $2 where id = $1", [w.match, w.player]);
    // P leaves for C; the match's squads no longer contain him by current club.
    await svc("update players set team_id = $2 where id = $1", [w.player, w.c]);
    await db.query("delete from roster_memberships where player_id = $1", [w.player]);
    const sub = await admin("gameweeks.manage");
    await asAdmin(sub, "update matches set gameweek_id = null where id = $1", [w.match]);
    const [row] = await q<{ motm_player_id: string }>(
      "select motm_player_id from matches where id = $1",
      [w.match],
    );
    expect(row.motm_player_id).toBe(w.player);
  });

  it("a match that is not played has no man of the match, even on an internal write", async () => {
    const w = await world();
    await svc("update matches set motm_player_id = $2 where id = $1", [w.match, w.player]);

    await db.exec("begin");
    try {
      await db.query("select set_config('vfa.internal_write', 'on', true)");
      await db.query(
        "update matches set status = 'scheduled', home_score = null, away_score = null, extra_time = false, penalties = false where id = $1",
        [w.match],
      );
      await db.exec("commit");
    } catch (error) {
      await db.exec("rollback");
      throw error;
    }

    const [row] = await q<{ motm_player_id: string | null }>(
      "select motm_player_id from matches where id = $1",
      [w.match],
    );
    expect(row.motm_player_id).toBeNull();
  });

  it("an internal write still skips the club check (merge_players relies on it)", async () => {
    const w = await world();
    // A player from neither club: refused normally, accepted on an internal write.
    const [stranger] = await q<{ id: string }>(
      "insert into players (team_id, name, position) values ($1, 'Stranger', 'MF') returning id",
      [w.c],
    );
    await expect(
      svc("update matches set motm_player_id = $2 where id = $1", [w.match, stranger.id]),
    ).rejects.toThrow(/Man of the match must play for one of the two clubs/);

    await db.exec("begin");
    try {
      await db.query("select set_config('vfa.internal_write', 'on', true)");
      await db.query("update matches set motm_player_id = $2 where id = $1", [w.match, stranger.id]);
      await db.exec("commit");
    } catch (error) {
      await db.exec("rollback");
      throw error;
    }
    const [row] = await q<{ motm_player_id: string }>(
      "select motm_player_id from matches where id = $1",
      [w.match],
    );
    expect(row.motm_player_id).toBe(stranger.id);
  });
});

describe("player awards keep their history", () => {
  async function tournamentAward(w: World) {
    const [award] = await q<{ id: string; team_id: string; club_name: string }>(
      `insert into player_awards (kind, competition_id, player_id, subject_name)
       values ('player_of_the_tournament', $1, $2, 'Probe Player') returning id, team_id, club_name`,
      [w.comp, w.player],
    );
    return award;
  }

  it("editing an award after the player moved keeps the club it was given with", async () => {
    const w = await world();
    const award = await tournamentAward(w);
    expect(award.team_id).toBe(w.a);

    // P moves to B, who is in the same competition.
    await svc("update players set team_id = $2 where id = $1", [w.player, w.b]);
    await db.query(
      `insert into roster_memberships (season_id, team_id, player_id, name, position)
       values ($1, $2, $3, 'Probe Player', 'FW')`,
      [w.season, w.b, w.player],
    );
    await db.query("update player_awards set note = 'Five goals' where id = $1", [award.id]);

    const [row] = await q<{ team_id: string; club_name: string; note: string }>(
      "select team_id, club_name, note from player_awards where id = $1",
      [award.id],
    );
    expect(row).toEqual({ team_id: w.a, club_name: award.club_name, note: "Five goals" });
  });

  it("editing an award after the club was renamed keeps the name it had", async () => {
    const w = await world();
    const award = await tournamentAward(w);
    await svc("update teams set name = name || ' renamed' where id = $1", [w.a]);
    await db.query("update player_awards set note = 'Captain' where id = $1", [award.id]);
    const [row] = await q<{ club_name: string }>(
      "select club_name from player_awards where id = $1",
      [award.id],
    );
    expect(row.club_name).toBe(award.club_name);
  });

  it("an edit cannot write the club by hand either", async () => {
    const w = await world();
    const award = await tournamentAward(w);
    await db.query("update player_awards set team_id = $2, club_name = 'Forged' where id = $1", [
      award.id,
      w.c,
    ]);
    const [row] = await q<{ team_id: string; club_name: string }>(
      "select team_id, club_name from player_awards where id = $1",
      [award.id],
    );
    expect(row).toEqual({ team_id: w.a, club_name: award.club_name });
  });

  it("changing the player re-derives the club", async () => {
    const w = await world();
    const award = await tournamentAward(w);
    const [other] = await q<{ id: string }>(
      "insert into players (team_id, name, position) values ($1, 'Other', 'DF') returning id",
      [w.c],
    );
    await db.query("update player_awards set player_id = $2, subject_name = 'Other' where id = $1", [
      award.id,
      other.id,
    ]);
    const [row] = await q<{ team_id: string }>("select team_id from player_awards where id = $1", [
      award.id,
    ]);
    expect(row.team_id).toBe(w.c);
  });

  it("changing the player still refuses one whose club is not in the competition", async () => {
    const w = await world();
    const award = await tournamentAward(w);
    const tag = randomUUID().slice(0, 8);
    const [outsider] = await q<{ id: string }>(
      "insert into teams (name, short_name, slug) values ($1, 'OUT', $1) returning id",
      [`Outsider ${tag}`],
    );
    const [p] = await q<{ id: string }>(
      "insert into players (team_id, name, position) values ($1, 'Out', 'DF') returning id",
      [outsider.id],
    );
    await expect(
      db.query("update player_awards set player_id = $2 where id = $1", [award.id, p.id]),
    ).rejects.toThrow(/That player's club is not in this competition/);
  });

  it("a player with an award cannot be deleted", async () => {
    const w = await world();
    await tournamentAward(w);
    // Without the award nothing else holds him: the delete itself is allowed.
    await db.query("delete from roster_memberships where player_id = $1", [w.player]);
    await expect(db.query("delete from players where id = $1", [w.player])).rejects.toThrow(
      /player_awards_player_id_fkey/,
    );
  });
});
