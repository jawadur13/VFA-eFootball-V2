/**
 * Season close and reopen (audit DATA-7, DOM-9, DOM-11 — migration 0042).
 *
 *   * close_season writes awards, snapshots, roster closes, competitions and
 *     the season row in one transaction, or nothing at all;
 *   * the champion and runner-up must take part in the competition;
 *   * reopen_season (owner only) undoes exactly what the close did — a player
 *     who genuinely left on closing day stays gone;
 *   * after the close the season lock holds, after the reopen it lets go;
 *   * the champion detection finds Season 8's real final: rounds 1–5, ties
 *     with legs, deciders in round 3, a 3rd-place game alone in round 4 and
 *     the final in round 5, with no bracket_slot and no next_match_id — and
 *     still finds it when the 3rd-place game shares the final's round.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { as, freshDb, grantCapability, makeProfile } from "./harness";
import { knockoutChampion, type BracketRow } from "../../src/lib/season-champion";

let db: PGlite;

beforeEach(async () => {
  db = await freshDb();
});

afterEach(async () => {
  await db?.close();
});

function svc<T>(fn: (d: PGlite) => Promise<T>) {
  return as(db, { role: "service_role" }, fn);
}

async function one<T>(sql: string, params: unknown[] = []): Promise<T> {
  const { rows } = await db.query<T>(sql, params);
  return rows[0];
}

async function team(name: string): Promise<string> {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  await db.query(
    "insert into teams (name, short_name, slug) values ($1, $2, $3) on conflict do nothing",
    [name, name.slice(0, 4).toUpperCase(), slug],
  );
  return (await one<{ id: string }>("select id from teams where name = $1", [name])).id;
}

type Fixture = {
  season: string;
  vpl: string;
  vcl: string;
  ko: string;
  clubs: Record<string, string>;
  players: { open: string; leftToday: string; leftEarlier: string; scorer: string };
  roster: { open: string; leftToday: string; leftEarlier: string };
};

/**
 * Season 8, as far as the close cares: VPL a league with two −1 adjustments,
 * VCL a swiss league phase and then a knockout shaped exactly like production.
 */
async function season8(sharedFinalRound = false): Promise<Fixture> {
  // One active season at a time; this one is ours.
  await db.query("update seasons set status = 'upcoming' where status = 'active'");
  const season = (
    await one<{ id: string }>(
      `insert into seasons (number, name, slug, status, started_on)
       values (80, 'Season 80', 'season-80', 'active', date '2026-06-02') returning id`,
    )
  ).id;
  await db.query(
    `insert into gameweeks (season_id, number, start_date, deadline, status)
     values ($1, 18, date '2026-10-01', timestamptz '2026-10-07 18:00+06', 'active'),
            ($1, 19, date '2026-10-08', timestamptz '2026-10-14 18:00+06', 'active')`,
    [season],
  );

  const names = {
    NR: "NR Elite",
    BL: "Blaze Dominion FC",
    DFT: "Dream Fail Team",
    MY: "Mystic Spyder",
    E: "S80 Club E",
    F: "S80 Club F",
    G: "S80 Club G",
    H: "S80 Club H",
    I: "S80 Club I",
    J: "S80 Club J",
    K: "S80 Club K",
    L: "S80 Club L",
  };
  const clubs: Record<string, string> = {};
  for (const [key, name] of Object.entries(names)) clubs[key] = await team(name);

  return svc(async (d) => {
    const q = async (sql: string, params: unknown[] = []) =>
      (await d.query<{ id: string }>(sql, params)).rows[0]?.id;

    const vpl = await q(
      `insert into competitions (season_id, code, name, slug, format, status)
       values ($1, 'VPL', 'VFA Premier League', 'vpl-80', 'round_robin', 'active') returning id`,
      [season],
    );
    const vcl = await q(
      `insert into competitions (season_id, code, name, slug, format, status)
       values ($1, 'VCL', 'VFA Champions League', 'vcl-80', 'swiss_ko', 'active') returning id`,
      [season],
    );
    for (const key of ["NR", "BL", "DFT", "MY"])
      await d.query("insert into competition_teams (competition_id, team_id) values ($1, $2)", [vpl, clubs[key]]);
    for (const key of Object.keys(names))
      await d.query("insert into competition_teams (competition_id, team_id) values ($1, $2)", [vcl, clubs[key]]);

    // --- VPL: Blaze and NR level on 7, NR docked a point, MY docked one too.
    const league = await q(
      `insert into stages (competition_id, name, type, "order") values ($1, 'League', 'league', 1) returning id`,
      [vpl],
    );
    const lr = await q("insert into rounds (stage_id, number) values ($1, 1) returning id", [league]);
    const leagueGame = (h: string, a: string, hs: number, as_: number) =>
      d.query(
        `insert into matches (competition_id, stage_id, round_id, home_team_id, away_team_id, status, home_score, away_score)
         values ($1, $2, $3, $4, $5, 'played', $6, $7)`,
        [vpl, league, lr, clubs[h], clubs[a], hs, as_],
      );
    await leagueGame("BL", "DFT", 2, 0);
    await leagueGame("BL", "MY", 1, 0);
    await leagueGame("NR", "DFT", 3, 0);
    await leagueGame("NR", "MY", 4, 0);
    await leagueGame("BL", "NR", 1, 1);
    for (const key of ["NR", "MY"])
      await d.query(
        "insert into standings_adjustments (stage_id, team_id, points, reason) values ($1, $2, -1, 'late kick-off')",
        [league, clubs[key]],
      );

    // --- VCL league phase (swiss): enough to exist.
    const swiss = await q(
      `insert into stages (competition_id, name, type, "order") values ($1, 'League Phase', 'swiss', 1) returning id`,
      [vcl],
    );
    const sr = await q("insert into rounds (stage_id, number) values ($1, 1) returning id", [swiss]);
    await d.query(
      `insert into matches (competition_id, stage_id, round_id, home_team_id, away_team_id, status, home_score, away_score)
       values ($1, $2, $3, $4, $5, 'played', 2, 1)`,
      [vcl, swiss, sr, clubs.NR, clubs.L],
    );

    // --- VCL knockout: rounds 1..5, no slots, no wiring.
    const ko = await q(
      `insert into stages (competition_id, name, type, "order") values ($1, 'Knockout', 'knockout', 2) returning id`,
      [vcl],
    );
    const labels = sharedFinalRound
      ? ["Play-off", "Quarter Final", "Semi Final", "Finals"]
      : ["Play-off", "Quarter Final", "Semi Final", "Third Place Play-off", "Final"];
    const rounds: string[] = [];
    for (const [i, label] of labels.entries())
      rounds.push(
        await q("insert into rounds (stage_id, number, label) values ($1, $2, $3) returning id", [ko, i + 1, label]),
      );

    const single = (round: number, h: string, a: string, hs: number, as_: number) =>
      q(
        `insert into matches (competition_id, stage_id, round_id, home_team_id, away_team_id, status, home_score, away_score)
         values ($1, $2, $3, $4, $5, 'played', $6, $7) returning id`,
        [vcl, ko, rounds[round - 1], clubs[h], clubs[a], hs, as_],
      );

    /** A two-legged tie; leg 2 is played the other way round. */
    const tie = async (
      round: number,
      h: string,
      a: string,
      leg1: [number, number],
      leg2: [number, number],
      decider?: [string, string, number, number],
    ) => {
      const node = await q(
        `insert into matches (competition_id, stage_id, round_id, home_team_id, away_team_id, is_two_legged)
         values ($1, $2, $3, $4, $5, true) returning id`,
        [vcl, ko, rounds[round - 1], clubs[h], clubs[a]],
      );
      await d.query(
        `insert into matches (competition_id, stage_id, round_id, home_team_id, away_team_id, tie_id, leg, status, home_score, away_score)
         values ($1, $2, $3, $4, $5, $6, 1, 'played', $7, $8),
                ($1, $2, $3, $5, $4, $6, 2, 'played', $9, $10)`,
        [vcl, ko, rounds[round - 1], clubs[h], clubs[a], node, leg1[0], leg1[1], leg2[0], leg2[1]],
      );
      await d.query("update matches set status = 'played' where id = $1", [node]);
      if (decider) {
        const m = await single(round, decider[0], decider[1], decider[2], decider[3]);
        await d.query("update matches set decider_match_id = $2 where id = $1", [node, m]);
      }
      return node;
    };

    await tie(1, "E", "I", [2, 0], [1, 1]);
    await tie(1, "F", "J", [2, 0], [1, 1]);
    await tie(1, "G", "K", [2, 0], [1, 1]);
    await tie(1, "H", "L", [2, 0], [1, 1]);
    await tie(2, "NR", "E", [3, 0], [0, 2]);
    await tie(2, "BL", "F", [3, 0], [0, 2]);
    await tie(2, "DFT", "G", [3, 0], [0, 2]);
    await tie(2, "MY", "H", [3, 0], [0, 2]);
    // Both semi-finals level on aggregate, settled by a decider in round 3.
    await tie(3, "BL", "NR", [2, 1], [1, 0], ["NR", "BL", 6, 4]);
    await tie(3, "DFT", "MY", [2, 1], [1, 0], ["MY", "DFT", 1, 3]);
    await single(4, "BL", "MY", 2, 1);
    await single(sharedFinalRound ? 4 : 5, "NR", "DFT", 5, 0);

    // --- squads
    const player = (name: string, club: string) =>
      q("insert into players (team_id, name, position) values ($1, $2, 'FW') returning id", [clubs[club], name]);
    const open = await player("S80 Open", "NR");
    const leftToday = await player("S80 Left Today", "BL");
    const leftEarlier = await player("S80 Left Earlier", "DFT");
    const scorer = await player("S80 Scorer", "NR");
    const membership = (p: string, club: string, leftOn: string | null) =>
      q(
        `insert into roster_memberships (season_id, team_id, player_id, name, position, joined_on, left_on)
         values ($1, $2, $3, 'x', 'FW', date '2026-06-01', ${leftOn ?? "null"}) returning id`,
        [season, clubs[club], p],
      );
    const roster = {
      open: await membership(open, "NR", null),
      // Released today, by a transfer: closing must not claim him.
      leftToday: await membership(leftToday, "BL", "(now() at time zone 'Asia/Dhaka')::date"),
      leftEarlier: await membership(leftEarlier, "DFT", "date '2026-08-01'"),
    };

    return { season, vpl, vcl, ko, clubs, players: { open, leftToday, leftEarlier, scorer }, roster };
  });
}

/** The knockout as the close report reads it. */
async function bracket(f: Fixture): Promise<BracketRow[]> {
  const { rows } = await db.query<{
    id: string;
    stage_id: string;
    order: number;
    number: number | null;
    label: string | null;
    bracket_slot: string | null;
    next_match_id: string | null;
    is_two_legged: boolean;
    tie_id: string | null;
    leg: number | null;
    decider_match_id: string | null;
    status: string;
    home_team_id: string | null;
    away_team_id: string | null;
    winner_team_id: string | null;
  }>(
    `select m.id, m.stage_id, s."order", r.number, r.label, m.bracket_slot, m.next_match_id,
            m.is_two_legged, m.tie_id, m.leg, m.decider_match_id, m.status::text as status,
            m.home_team_id, m.away_team_id, m.winner_team_id
     from matches m join stages s on s.id = m.stage_id left join rounds r on r.id = m.round_id
     where m.competition_id = $1 and s.type = 'knockout'
     order by m.id`,
    [f.vcl],
  );
  return rows.map((m) => ({
    id: m.id,
    stageId: m.stage_id,
    stageOrder: m.order,
    roundNumber: m.number,
    roundLabel: m.label,
    bracketSlot: m.bracket_slot,
    nextMatchId: m.next_match_id,
    isTwoLegged: m.is_two_legged,
    tieId: m.tie_id,
    leg: m.leg,
    deciderMatchId: m.decider_match_id,
    status: m.status,
    homeTeamId: m.home_team_id,
    awayTeamId: m.away_team_id,
    winnerTeamId: m.winner_team_id,
  }));
}

function payload(f: Fixture, over: Record<string, unknown> = {}) {
  return {
    started_on: "2026-06-02",
    ended_on: "2026-10-14",
    competitions: [
      { id: f.vpl, champion_team_id: f.clubs.BL, runner_up_team_id: f.clubs.NR },
      { id: f.vcl, champion_team_id: f.clubs.NR, runner_up_team_id: f.clubs.DFT },
    ],
    player_awards: [
      { competition_id: f.vcl, kind: "top_scorer", player_id: f.players.scorer, value: 9 },
      { competition_id: null, kind: "top_scorer", player_id: f.players.scorer, value: 21 },
      { competition_id: null, kind: "top_assister", player_id: f.players.open, value: 7 },
    ],
    ...over,
  };
}

async function closer(): Promise<string> {
  const id = await makeProfile(db, { role: "admin" });
  await grantCapability(db, id, "season.close");
  return id;
}

function close(sub: string, season: string, body: unknown) {
  return as(db, { role: "authenticated", sub }, (d) =>
    d.query<{ close_season: Record<string, number> }>("select public.close_season($1, $2::jsonb)", [
      season,
      JSON.stringify(body),
    ]),
  );
}

function reopen(sub: string, season: string) {
  return as(db, { role: "authenticated", sub }, (d) => d.query("select public.reopen_season($1)", [season]));
}

async function state(f: Fixture) {
  const season = await one<{
    status: string;
    ended_on: string | null;
    started_on: string | null;
    closed_at: string | null;
    rulebook: unknown;
  }>(
    "select status::text, ended_on::text, started_on::text, closed_at, rulebook_snapshot as rulebook from seasons where id = $1",
    [f.season],
  );
  const { rows: comps } = await db.query<{ id: string; status: string; champion_team_id: string | null }>(
    "select id, status::text, champion_team_id from competitions where season_id = $1 order by code",
    [f.season],
  );
  const { rows: awards } = await db.query<{
    competition_id: string | null;
    kind: string;
    team_id: string | null;
    player_id: string | null;
    subject_name: string;
    value: number | null;
  }>(
    "select competition_id, kind::text, team_id, player_id, subject_name, value from season_awards where season_id = $1",
    [f.season],
  );
  const snapshots = Number(
    (await one<{ n: number }>("select count(*)::int as n from season_team_snapshots where season_id = $1", [f.season])).n,
  );
  const roster = async (id: string) =>
    one<{ left_on: string | null; closed: boolean }>(
      "select left_on::text, closed_by_season_close as closed from roster_memberships where id = $1",
      [id],
    );
  return {
    season,
    comps,
    awards,
    snapshots,
    open: await roster(f.roster.open),
    leftToday: await roster(f.roster.leftToday),
    leftEarlier: await roster(f.roster.leftEarlier),
  };
}

const today = async () =>
  (await one<{ d: string }>("select ((now() at time zone 'Asia/Dhaka')::date)::text as d")).d;

describe("champion detection on Season 8's shape", () => {
  it("names NR Elite champion of VCL and Dream Fail Team runner-up", async () => {
    const f = await season8();
    expect(knockoutChampion(await bracket(f))).toMatchObject({
      kind: "decided",
      champion: f.clubs.NR,
      runnerUp: f.clubs.DFT,
    });
  });

  it("does not take the 3rd-place game for the final when they share round 4", async () => {
    const f = await season8(true);
    expect(knockoutChampion(await bracket(f))).toMatchObject({
      kind: "decided",
      champion: f.clubs.NR,
      runnerUp: f.clubs.DFT,
    });
  });

  it("reads VPL's table with its adjustments: Blaze first, NR Elite second", async () => {
    const f = await season8();
    const { rows } = await db.query<{ team_id: string; rank: number }>(
      `select st.team_id, st.rank from standings st join stages s on s.id = st.stage_id
       where s.competition_id = $1 and st.group_id is null and st.rank in (1, 2) order by st.rank`,
      [f.vpl],
    );
    expect(rows.map((r) => r.team_id)).toEqual([f.clubs.BL, f.clubs.NR]);
  });
});

describe("0042 · close_season", () => {
  it("writes the whole archive in one call, and nothing needs MOTM or scorers", async () => {
    const f = await season8();
    await db.query("insert into rule_publications (content) values ('{\"v\": 1}'::jsonb)");
    const who = await closer();
    const before = await state(f);

    await close(who, f.season, payload(f));
    const after = await state(f);
    const day = await today();

    expect(after.season.status).toBe("completed");
    expect(after.season.ended_on).toBe("2026-10-14");
    expect(after.season.started_on).toBe("2026-06-02");
    expect(after.season.closed_at).not.toBeNull();
    expect(after.season.rulebook).toEqual({ v: 1 });

    expect(after.comps).toEqual([
      { id: f.vpl, status: "completed", champion_team_id: f.clubs.BL },
      { id: f.vcl, status: "completed", champion_team_id: f.clubs.NR },
    ]);

    const teamAward = (comp: string, kind: string) =>
      after.awards.find((a) => a.competition_id === comp && a.kind === kind);
    expect(teamAward(f.vcl, "champion")).toMatchObject({ team_id: f.clubs.NR, subject_name: "NR Elite" });
    expect(teamAward(f.vcl, "runner_up")).toMatchObject({ team_id: f.clubs.DFT, subject_name: "Dream Fail Team" });
    expect(teamAward(f.vpl, "champion")).toMatchObject({ team_id: f.clubs.BL, subject_name: "Blaze Dominion FC" });
    expect(teamAward(f.vpl, "runner_up")).toMatchObject({ team_id: f.clubs.NR });
    expect(after.awards.filter((a) => a.player_id !== null)).toHaveLength(3);
    expect(after.awards).toHaveLength(7);
    expect(
      after.awards.find((a) => a.competition_id === null && a.kind === "top_scorer"),
    ).toMatchObject({ player_id: f.players.scorer, subject_name: "S80 Scorer", value: 21 });

    // Every club in any of the season's competitions, once.
    expect(after.snapshots).toBe(12);

    expect(before.open).toEqual({ left_on: null, closed: false });
    expect(after.open).toEqual({ left_on: day, closed: true });
    expect(after.leftToday).toEqual(before.leftToday);
    expect(after.leftEarlier).toEqual({ left_on: "2026-08-01", closed: false });
  });

  it("falls back to today when no Gameweek has ended", async () => {
    const f = await season8();
    await close(await closer(), f.season, payload(f, { ended_on: null, started_on: null }));
    const after = await state(f);
    expect(after.season.ended_on).toBe(await today());
    expect(after.season.started_on).toBe("2026-06-02");
  });

  it("locks the season afterwards, even for the owner", async () => {
    const f = await season8();
    const owner = await makeProfile(db, { role: "admin", isOwner: true });
    await close(owner, f.season, payload(f));

    await expect(
      as(db, { role: "authenticated", sub: owner }, (d) =>
        d.query("update matches set home_score = 9 where competition_id = $1", [f.vpl]),
      ),
    ).rejects.toThrow(/closed and read-only/);
    await expect(close(owner, f.season, payload(f))).rejects.toThrow(/already closed/);
  });

  it("refuses a champion who did not take part, and changes nothing", async () => {
    const f = await season8();
    const outsider = await team("S80 Outsider");
    const who = await closer();
    const before = await state(f);

    await expect(
      close(
        who,
        f.season,
        payload(f, {
          competitions: [{ id: f.vpl, champion_team_id: outsider, runner_up_team_id: null }],
        }),
      ),
    ).rejects.toThrow(/did not take part/);
    expect(await state(f)).toEqual(before);
  });

  it("refuses the same club as champion and runner-up", async () => {
    const f = await season8();
    await expect(
      close(
        await closer(),
        f.season,
        payload(f, {
          competitions: [{ id: f.vcl, champion_team_id: f.clubs.NR, runner_up_team_id: f.clubs.NR }],
        }),
      ),
    ).rejects.toThrow(/cannot also be the runner-up/);
  });

  it("refuses a competition from another season", async () => {
    const f = await season8();
    const other = await one<{ id: string }>(
      "select c.id from competitions c where c.season_id <> $1 limit 1",
      [f.season],
    );
    await expect(
      close(
        await closer(),
        f.season,
        payload(f, { competitions: [{ id: other.id, champion_team_id: null, runner_up_team_id: null }] }),
      ),
    ).rejects.toThrow(/not part of this season/);
  });

  it("leaves everything as it was when a write fails partway through", async () => {
    const f = await season8();
    // An award from an earlier close that a failed close must not lose.
    await svc((d) =>
      d.query(
        `insert into season_awards (season_id, competition_id, kind, team_id, subject_name)
         values ($1, $2, 'champion', $3, 'old')`,
        [f.season, f.vpl, f.clubs.MY],
      ),
    );
    const before = await state(f);

    // The same award twice passes validation and fails on the unique index,
    // after the old awards are deleted and the champions are written.
    const dup = { competition_id: f.vcl, kind: "top_scorer", player_id: f.players.scorer, value: 9 };
    await expect(
      close(await closer(), f.season, payload(f, { player_awards: [dup, dup] })),
    ).rejects.toThrow();

    const after = await state(f);
    expect(after).toEqual(before);
    expect(after.awards).toEqual([expect.objectContaining({ subject_name: "old" })]);
    expect(after.season.status).toBe("active");
  });

  it("is refused without season.close, and not callable by anon", async () => {
    const f = await season8();
    const admin = await makeProfile(db, { role: "admin" });
    await grantCapability(db, admin, "competitions.manage");
    await expect(close(admin, f.season, payload(f))).rejects.toThrow(/season.close/);

    await expect(
      as(db, { role: "anon" }, (d) =>
        d.query("select public.close_season($1, '{}'::jsonb)", [f.season]),
      ),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("0042 · reopen_season", () => {
  it("is the owner's alone — a super admin cannot", async () => {
    const f = await season8();
    const superAdmin = await makeProfile(db, { role: "admin", isSuperAdmin: true });
    await close(superAdmin, f.season, payload(f));
    await expect(reopen(superAdmin, f.season)).rejects.toThrow(/owner/);
    expect((await state(f)).season.status).toBe("completed");
  });

  it("undoes exactly what the close did, and the season can be edited and closed again", async () => {
    const f = await season8();
    const owner = await makeProfile(db, { role: "admin", isOwner: true });
    const before = await state(f);

    await close(owner, f.season, payload(f));
    await reopen(owner, f.season);
    const after = await state(f);

    expect(after.season).toMatchObject({ status: "active", ended_on: null, closed_at: null, rulebook: null });
    expect(after.comps.map((c) => c.status)).toEqual(["active", "active"]);
    expect(after.awards).toEqual([]);
    expect(after.snapshots).toBe(0);
    // Reopened because the close ended it…
    expect(after.open).toEqual({ left_on: null, closed: false });
    // …but the player released on closing day stays released.
    expect(after.leftToday).toEqual(before.leftToday);
    expect(after.leftEarlier).toEqual(before.leftEarlier);

    // The lock lets go.
    await as(db, { role: "authenticated", sub: owner }, (d) =>
      d.query("update matches set home_score = 3 where competition_id = $1 and status = 'played' and stage_id in (select id from stages where type = 'league')", [f.vpl]),
    );

    // And closing again rebuilds the archive.
    await close(owner, f.season, payload(f));
    const again = await state(f);
    expect(again.season.status).toBe("completed");
    expect(again.awards).toHaveLength(7);
    expect(again.open.closed).toBe(true);
  });

  it("refuses while another season is active", async () => {
    const f = await season8();
    const owner = await makeProfile(db, { role: "admin", isOwner: true });
    await close(owner, f.season, payload(f));
    await db.query(
      "insert into seasons (number, name, slug, status) values (81, 'Season 81', 'season-81', 'active')",
    );
    await expect(reopen(owner, f.season)).rejects.toThrow(/Season 81 is running/);
  });
});
