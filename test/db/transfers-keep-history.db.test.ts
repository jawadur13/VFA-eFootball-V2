/**
 * Transfers keep history (audit DOM-5, DATA-13, DATA-15, DOM-12; migration
 * 0038): a move is one write that records the Gameweek, a player is judged
 * against the club they were at when the match was played, and a stats row
 * cannot claim a competition or a club the match does not have.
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

type Row = Record<string, unknown>;

async function q<T = Row>(sql: string, params: unknown[] = []) {
  const { rows } = await db.query<T>(sql, params);
  return rows;
}

const asService = <T,>(fn: (d: PGlite) => Promise<T>) => as(db, { role: "service_role" }, fn);
const svc = (sql: string, params: unknown[] = []) => asService((d) => d.query(sql, params));
const asUser = (sub: string, sql: string, params: unknown[] = []) =>
  as(db, { role: "authenticated", sub }, (d) => d.query<Row>(sql, params));

/**
 * Season 9 (active) with Gameweeks 5, 9 and 10, three clubs A, B, C, a player
 * P at A with an open membership from before the season, and a league stage.
 * Gameweek 9 is current: P moves after it.
 */
async function world() {
  const [season] = await q<{ id: string }>("select id from seasons where status = 'active'");
  const teams = await q<{ id: string; name: string }>(
    "select id, name from teams order by name limit 3",
  );
  const [a, b, c] = teams;
  await db.query("update gameweeks set is_current = false where season_id = $1", [season.id]);
  const gw: Record<number, string> = {};
  for (const n of [905, 909, 910]) {
    const [row] = await q<{ id: string }>(
      `insert into gameweeks (season_id, number, start_date, deadline, is_current)
       values ($1, $2, '2026-01-01', '2026-01-08', $3) returning id`,
      [season.id, n, n === 909],
    );
    gw[n] = row.id;
  }
  const [stage] = await q<{ id: string; competition_id: string }>(
    `insert into stages (competition_id, name, type)
     select c.id, 'Probe league', 'league' from competitions c
     where c.season_id = $1 and c.code = 'VPL' returning id, competition_id`,
    [season.id],
  );
  const [p] = await q<{ id: string }>(
    "insert into players (team_id, name, position, captain_rank) values ($1, 'Probe Mover', 'FW', 1) returning id",
    [a.id],
  );
  await q(
    `insert into roster_memberships (season_id, team_id, player_id, name, position)
     values ($1, $2, $3, 'Probe Mover', 'FW')`,
    [season.id, a.id, p.id],
  );

  const admin = await makeProfile(db, { role: "admin" });
  await grantCapability(db, admin, "players.manage");
  await grantCapability(db, admin, "results.enter");

  return { season: season.id, a, b, c, gw, stage, player: p.id, admin };
}

type World = Awaited<ReturnType<typeof world>>;

/** A played match in a Gameweek, written by the server. */
async function match(w: World, home: string, away: string, gameweek: string | null) {
  return asService(async (d) => {
    const { rows } = await d.query<{ id: string }>(
      `insert into matches (competition_id, stage_id, gameweek_id, home_team_id, away_team_id)
       values ($1, $2, $3, $4, $5) returning id`,
      [w.stage.competition_id, w.stage.id, gameweek, home, away],
    );
    await d.query(
      "update matches set status = 'played', home_score = 1, away_score = 0 where id = $1",
      [rows[0].id],
    );
    return rows[0].id;
  });
}

const transfer = (sub: string, player: string, to: string | null) =>
  asUser(sub, "select public.transfer_player($1, $2)", [player, to]);

describe("transfer_player", () => {
  it("closes the old spell and opens the new one, with today's date and the current Gameweek", async () => {
    const w = await world();
    await transfer(w.admin, w.player, w.b.id);

    const [today] = await q<{ d: string }>(
      "select ((now() at time zone 'Asia/Dhaka')::date)::text as d",
    );
    const spells = await q<{
      team_id: string;
      joined_on: string;
      left_on: string | null;
      joined_gameweek_id: string | null;
      left_gameweek_id: string | null;
    }>(
      `select team_id, joined_on::text, left_on::text, joined_gameweek_id, left_gameweek_id
       from roster_memberships where player_id = $1 order by left_on nulls last`,
      [w.player],
    );
    expect(spells).toEqual([
      {
        team_id: w.a.id,
        joined_on: expect.any(String),
        left_on: today.d,
        joined_gameweek_id: null,
        left_gameweek_id: w.gw[909],
      },
      {
        team_id: w.b.id,
        joined_on: today.d,
        left_on: null,
        joined_gameweek_id: w.gw[909],
        left_gameweek_id: null,
      },
    ]);
    const [p] = await q<{ team_id: string; captain_rank: number | null }>(
      "select team_id, captain_rank from players where id = $1",
      [w.player],
    );
    expect(p).toEqual({ team_id: w.b.id, captain_rank: null });
  });

  it("moves the rank-1 captain into a club that already has one, clearing the rank", async () => {
    const w = await world();
    await q(
      "insert into players (team_id, name, position, captain_rank) values ($1, 'Their Captain', 'DF', 1)",
      [w.b.id],
    );
    await transfer(w.admin, w.player, w.b.id);
    const [p] = await q<{ team_id: string; captain_rank: number | null }>(
      "select team_id, captain_rank from players where id = $1",
      [w.player],
    );
    expect(p).toEqual({ team_id: w.b.id, captain_rank: null });
  });

  it("releases to free agency with a null club", async () => {
    const w = await world();
    await transfer(w.admin, w.player, null);
    expect(await q("select 1 from roster_memberships where player_id = $1 and left_on is null", [w.player])).toHaveLength(0);
    const [p] = await q<{ team_id: string | null }>("select team_id from players where id = $1", [w.player]);
    expect(p.team_id).toBeNull();
  });

  it("refuses without players.manage, and changes nothing", async () => {
    const w = await world();
    const plain = await makeProfile(db, { role: "admin" });
    await expect(transfer(plain, w.player, w.b.id)).rejects.toThrow(/permission/i);
    await expect(
      as(db, { role: "anon" }, (d) => d.query("select public.transfer_player($1, $2)", [w.player, w.b.id])),
    ).rejects.toThrow();
    const [p] = await q<{ team_id: string }>("select team_id from players where id = $1", [w.player]);
    expect(p.team_id).toBe(w.a.id);
  });
});

describe("a player is judged by the club they were at when the match was played", () => {
  it("a Gameweek 5 goal for the old club inserts fine after the move", async () => {
    const w = await world();
    const m = await match(w, w.a.id, w.c.id, w.gw[905]);
    await transfer(w.admin, w.player, w.b.id);

    const [club] = (
      await asUser(w.admin, "select public.club_at_match($1, $2) as club", [w.player, m])
    ).rows as { club: string }[];
    expect(club.club).toBe(w.a.id);

    await asUser(
      w.admin,
      `insert into player_match_stats (match_id, competition_id, team_id, player_id, goals)
       values ($1, $2, $3, $4, 1)`,
      [m, w.stage.competition_id, w.a.id, w.player],
    );
    expect(await q("select 1 from player_match_stats where match_id = $1", [m])).toHaveLength(1);

    const listed = (await asUser(w.admin, "select * from public.players_at_match($1)", [m]))
      .rows as { player_id: string; team_id: string }[];
    expect(listed).toContainEqual({ player_id: w.player, team_id: w.a.id });
  });

  it("a Gameweek 5 man of the match for the new club is rejected", async () => {
    const w = await world();
    const m = await match(w, w.b.id, w.c.id, w.gw[905]);
    await transfer(w.admin, w.player, w.b.id);

    await expect(
      asUser(w.admin, "update matches set motm_player_id = $2 where id = $1", [m, w.player]),
    ).rejects.toThrow(/Man of the match must play for one of the two clubs/);

    // And from Gameweek 10 on he is the new club's.
    const later = await match(w, w.b.id, w.c.id, w.gw[910]);
    await asUser(w.admin, "update matches set motm_player_id = $2 where id = $1", [later, w.player]);
  });

  it("a goal for a club that is not in the match is rejected", async () => {
    const w = await world();
    const m = await match(w, w.b.id, w.c.id, w.gw[905]);
    await expect(
      asUser(
        w.admin,
        `insert into player_match_stats (match_id, competition_id, team_id, player_id, goals)
         values ($1, $2, $3, $4, 1)`,
        [m, w.stage.competition_id, w.a.id, w.player],
      ),
    ).rejects.toThrow(/did not play for that club/i);
  });

  it("a crafted competition_id is overwritten with the match's own", async () => {
    const w = await world();
    const m = await match(w, w.a.id, w.c.id, w.gw[905]);
    const [other] = await q<{ id: string }>(
      "select id from competitions where season_id = $1 and id <> $2 limit 1",
      [w.season, w.stage.competition_id],
    );
    expect(other).toBeDefined();
    await asUser(
      w.admin,
      `insert into player_match_stats (match_id, competition_id, team_id, player_id, goals)
       values ($1, $2, $3, $4, 1)`,
      [m, other.id, w.a.id, w.player],
    );
    const [row] = await q<{ competition_id: string }>(
      "select competition_id from player_match_stats where match_id = $1",
      [m],
    );
    expect(row.competition_id).toBe(w.stage.competition_id);
  });

  it("player of the week is judged by the Gameweek's squads and keeps the club name", async () => {
    const w = await world();
    await match(w, w.a.id, w.c.id, w.gw[905]);
    // Release-all: he has no club at all now.
    await transfer(w.admin, w.player, null);

    await asUser(
      w.admin,
      `insert into player_awards (kind, gameweek_id, player_id, subject_name)
       values ('player_of_the_week', $1, $2, 'Probe Mover')`,
      [w.gw[905], w.player],
    );
    const [award] = await q<{ team_id: string; club_name: string }>(
      "select team_id, club_name from player_awards where gameweek_id = $1",
      [w.gw[905]],
    );
    expect(award).toEqual({ team_id: w.a.id, club_name: w.a.name });
  });
});

describe("rows written before 0038 keep working", () => {
  /**
   * An archive: a completed season, a match with no Gameweek, a membership
   * with dates and no Gameweek ids (how production's look), a player who has
   * since been released, and a stats row written before the trigger existed.
   */
  async function archive(withMembership: boolean) {
    const w = await world();
    const [old] = await q<{ id: string }>(
      "insert into seasons (number, name, slug, status) values (3, 'Old', 'old', 'upcoming') returning id",
    );
    const [comp] = await q<{ id: string }>(
      `insert into competitions (season_id, code, name, slug, format)
       values ($1, 'VPL', 'Old league', 'old-league', 'round_robin') returning id`,
      [old.id],
    );
    const [st] = await q<{ id: string }>(
      "insert into stages (competition_id, name, type) values ($1, 'League', 'league') returning id",
      [comp.id],
    );
    const m = await asService(async (d) => {
      const { rows } = await d.query<{ id: string }>(
        `insert into matches (competition_id, stage_id, home_team_id, away_team_id)
         values ($1, $2, $3, $4) returning id`,
        [comp.id, st.id, w.a.id, w.c.id],
      );
      return rows[0];
    });
    if (withMembership) {
      await q(
        `insert into roster_memberships (season_id, team_id, player_id, name, position, joined_on, left_on)
         values ($1, $2, $3, 'Probe Mover', 'FW', '2025-01-01', '2025-06-01')`,
        [old.id, w.a.id, w.player],
      );
    }
    // Written as it was before the trigger: straight in.
    await db.exec("begin");
    await db.exec("set local session_replication_role = replica");
    await db.query(
      `insert into player_match_stats (match_id, competition_id, team_id, player_id, goals)
       values ($1, $2, $3, $4, 1)`,
      [m.id, comp.id, w.a.id, w.player],
    );
    await db.exec("commit");
    await svc("update players set team_id = null, captain_rank = null where id = $1", [w.player]);
    await svc("update seasons set status = 'completed' where id = $1", [old.id]);
    return { ...w, old: old.id, match: m.id };
  }

  for (const withMembership of [true, false]) {
    it(`an archive goal can be corrected (${withMembership ? "membership without Gameweeks" : "no membership at all"})`, async () => {
      const w = await archive(withMembership);

      // The server, while the season is closed.
      await asService((d) =>
        d.query("update player_match_stats set goals = 2 where match_id = $1", [w.match]),
      );

      // An admin, once the owner reopens it.
      await svc("update seasons set status = 'upcoming' where id = $1", [w.old]);
      await asUser(w.admin, "update player_match_stats set goals = 3 where match_id = $1", [w.match]);

      const [row] = await q<{ goals: number }>(
        "select goals from player_match_stats where match_id = $1",
        [w.match],
      );
      expect(row.goals).toBe(3);
    });
  }

  it("a match whose man of the match predates the rule can still have its score corrected", async () => {
    const w = await world();
    const m = await match(w, w.b.id, w.c.id, w.gw[905]);
    // A pick the new rule would refuse, recorded before it existed.
    await db.exec("begin");
    await db.exec("set local session_replication_role = replica");
    await db.query("update matches set motm_player_id = $2 where id = $1", [m, w.player]);
    await db.exec("commit");

    await asUser(w.admin, "update matches set home_score = 2 where id = $1", [m]);
    const [row] = await q<{ home_score: number; motm_player_id: string }>(
      "select home_score, motm_player_id from matches where id = $1",
      [m],
    );
    expect(row).toEqual({ home_score: 2, motm_player_id: w.player });
  });

  it("a new archive goal is accepted from a membership with no Gameweek ids", async () => {
    const w = await archive(true);
    await svc("update seasons set status = 'upcoming' where id = $1", [w.old]);
    await q("delete from player_match_stats where match_id = $1", [w.match]);
    const [comp] = await q<{ competition_id: string }>("select competition_id from matches where id = $1", [w.match]);
    await asUser(
      w.admin,
      `insert into player_match_stats (match_id, competition_id, team_id, player_id, goals)
       values ($1, $2, $3, $4, 1)`,
      [w.match, comp.competition_id, w.a.id, w.player],
    );
  });
});
