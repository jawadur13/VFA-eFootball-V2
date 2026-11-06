/**
 * Knockout edges (audit DOM-6, DOM-7, DOM-8 — migration 0041).
 *
 *   * a BYE advances its one club;
 *   * a played single knockout match cannot be saved level with no shootout
 *     and no decider — but a tie, a leg, a decider with penalties and an
 *     untouched old row are all left alone;
 *   * deleting a match takes back the club it advanced.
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

function svc<T>(fn: (d: PGlite) => Promise<T>) {
  return as(db, { role: "service_role" }, fn);
}

type Ctx = { comp: string; stage: string; round: string; a: string; b: string; c: string };

async function setup(stageType: "knockout" | "league" = "knockout"): Promise<Ctx> {
  const { rows: s } = await db.query<{ id: string }>("select id from seasons limit 1");
  const { rows: t } = await db.query<{ id: string }>("select id from teams order by name limit 3");
  const { rows: comp } = await db.query<{ id: string }>(
    `insert into competitions (season_id, code, name, slug, format)
     values ($1, 'VCC', 'Test cup', 'test-cup', $2::competition_format)
     on conflict (season_id, code) do update set name = excluded.name returning id`,
    [s[0].id, stageType === "knockout" ? "knockout" : "round_robin"],
  );
  const { rows: st } = await db.query<{ id: string }>(
    "insert into stages (competition_id, name, type) values ($1, 'Stage', $2::stage_type) returning id",
    [comp[0].id, stageType],
  );
  const { rows: r } = await db.query<{ id: string }>(
    "insert into rounds (stage_id, number) values ($1, 1) returning id",
    [st[0].id],
  );
  return { comp: comp[0].id, stage: st[0].id, round: r[0].id, a: t[0].id, b: t[1].id, c: t[2].id };
}

type MatchIn = {
  home?: string | null;
  away?: string | null;
  status?: string;
  hs?: number | null;
  as_?: number | null;
  penalties?: boolean;
  hp?: number | null;
  ap?: number | null;
  pwin?: string | null;
  next?: string | null;
  slot?: string | null;
  twoLegged?: boolean;
  tie?: string | null;
  leg?: number | null;
};

async function insert(ctx: Ctx, m: MatchIn): Promise<string> {
  return svc(async (d) => {
    const { rows } = await d.query<{ id: string }>(
      `insert into matches (competition_id, stage_id, round_id, home_team_id, away_team_id,
                            status, home_score, away_score, penalties, home_pens, away_pens,
                            penalty_winner_team_id, next_match_id, next_slot,
                            is_two_legged, tie_id, leg)
       values ($1, $2, $3, $4, $5, $6::match_status, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
       returning id`,
      [
        ctx.comp, ctx.stage, ctx.round,
        m.home === undefined ? ctx.a : m.home,
        m.away === undefined ? ctx.b : m.away,
        m.status ?? "scheduled",
        m.hs ?? null, m.as_ ?? null,
        m.penalties ?? false, m.hp ?? null, m.ap ?? null, m.pwin ?? null,
        m.next ?? null, m.slot ?? null,
        m.twoLegged ?? false, m.tie ?? null, m.leg ?? null,
      ],
    );
    return rows[0].id;
  });
}

function update(id: string, set: string, params: unknown[] = []) {
  return svc((d) => d.query(`update matches set ${set} where id = $1`, [id, ...params]));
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

const LEVEL = /cannot end level/;

describe("0041 · a BYE advances", () => {
  it("names the one club as winner and carries it forward", async () => {
    const ctx = await setup();
    const final = await insert(ctx, { home: null, away: null });
    const bye = await insert(ctx, { home: ctx.c, away: null, status: "bye", next: final, slot: "home" });

    expect((await row(bye)).winner_team_id).toBe(ctx.c);
    expect((await row(final)).home_team_id).toBe(ctx.c);
  });

  it("also when a scheduled match is turned into a bye", async () => {
    const ctx = await setup();
    const final = await insert(ctx, { home: null, away: null });
    const m = await insert(ctx, { home: null, away: ctx.b, next: final, slot: "away" });
    await update(m, "status = 'bye'");

    expect((await row(m)).winner_team_id).toBe(ctx.b);
    expect((await row(final)).away_team_id).toBe(ctx.b);
  });

  it("names nobody when both clubs are set", async () => {
    const ctx = await setup();
    const m = await insert(ctx, { status: "bye" });
    expect((await row(m)).winner_team_id).toBeNull();
  });
});

describe("0041 · a played knockout match cannot end level with nobody through", () => {
  it("refuses a level single match with no penalties, on insert and on update", async () => {
    const ctx = await setup();
    await expect(insert(ctx, { status: "played", hs: 1, as_: 1 })).rejects.toThrow(LEVEL);

    const m = await insert(ctx, {});
    await expect(update(m, "status = 'played', home_score = 2, away_score = 2")).rejects.toThrow(LEVEL);
  });

  it("refuses a shootout whose score is level", async () => {
    const ctx = await setup();
    await expect(
      insert(ctx, { status: "played", hs: 1, as_: 1, penalties: true, hp: 3, ap: 3 }),
    ).rejects.toThrow(LEVEL);
  });

  it("lets the shootout's winner follow in a second save (the 0013 path)", async () => {
    const ctx = await setup();
    const m = await insert(ctx, { status: "played", hs: 1, as_: 1, penalties: true });
    expect((await row(m)).winner_team_id).toBeNull();
    await update(m, "penalty_winner_team_id = $2", [ctx.b]);
    expect((await row(m)).winner_team_id).toBe(ctx.b);
  });

  it("accepts a level match settled on penalties", async () => {
    const ctx = await setup();
    const m = await insert(ctx, { status: "played", hs: 1, as_: 1, penalties: true, hp: 4, ap: 5 });
    expect((await row(m)).winner_team_id).toBe(ctx.b);
  });

  it("accepts a shootout recorded only by its winner (0013)", async () => {
    const ctx = await setup();
    const m = await insert(ctx, { status: "played", hs: 0, as_: 0, penalties: true, pwin: ctx.a });
    expect((await row(m)).winner_team_id).toBe(ctx.a);
  });

  it("accepts a won match, a level live match and a level league match", async () => {
    const ctx = await setup();
    await insert(ctx, { status: "played", hs: 2, as_: 1 });
    await insert(ctx, { status: "live", hs: 1, as_: 1 });
    const league = await setup("league");
    await insert(league, { status: "played", hs: 1, as_: 1 });
  });

  it("accepts a level leg, and a level tie row (Season 8 shape: settled by a decider)", async () => {
    const ctx = await setup();
    const tie = await insert(ctx, { twoLegged: true });
    const leg1 = await insert(ctx, { tie, leg: 1 });
    const leg2 = await insert(ctx, { home: ctx.b, away: ctx.a, tie, leg: 2 });
    await update(leg1, "status = 'played', home_score = 2, away_score = 2");
    await update(leg2, "status = 'played', home_score = 1, away_score = 1");
    await update(tie, "status = 'played'");
    expect((await row(tie)).winner_team_id).toBeNull();

    // The decider is a single match: level, it needs its penalties, and with
    // them it settles the tie.
    await expect(
      insert(ctx, { home: ctx.b, away: ctx.a, status: "played", hs: 3, as_: 3 }),
    ).rejects.toThrow(LEVEL);
    const decider = await insert(ctx, {
      home: ctx.b, away: ctx.a, status: "played", hs: 3, as_: 3, penalties: true, hp: 5, ap: 4,
    });
    await update(tie, "decider_match_id = $2", [decider]);
    expect((await row(tie)).winner_team_id).toBe(ctx.b);
  });

  it("does not judge an existing level row on an unrelated update", async () => {
    const ctx = await setup();
    // A row already in the database before this rule existed.
    await db.exec("alter table matches disable trigger matches_knockout_level_guard");
    const old = await insert(ctx, { status: "played", hs: 1, as_: 1 });
    await db.exec("alter table matches enable trigger matches_knockout_level_guard");

    await update(old, "bracket_slot = 'QF1'");
    await update(old, "extra_time = true");
    // Touching the result itself is judged.
    await expect(update(old, "home_score = 2, away_score = 2")).rejects.toThrow(LEVEL);
  });
});

describe("0041 · deleting a feeder takes back the club it advanced", () => {
  it("clears the slot it filled", async () => {
    const ctx = await setup();
    const semi = await insert(ctx, { home: null, away: ctx.c });
    const qf = await insert(ctx, { status: "played", hs: 2, as_: 1, next: semi, slot: "home" });
    expect((await row(semi)).home_team_id).toBe(ctx.a);

    await svc((d) => d.query("delete from matches where id = $1", [qf]));
    expect(await row(semi)).toMatchObject({ home_team_id: null, away_team_id: ctx.c });
  });

  it("leaves a slot an admin has since set by hand", async () => {
    const ctx = await setup();
    const semi = await insert(ctx, { home: null, away: null });
    const qf = await insert(ctx, { status: "played", hs: 2, as_: 1, next: semi, slot: "home" });
    await update(semi, "home_team_id = $2", [ctx.c]);

    await svc((d) => d.query("delete from matches where id = $1", [qf]));
    expect((await row(semi)).home_team_id).toBe(ctx.c);
  });

  it("leaves a played next match as it was played", async () => {
    const ctx = await setup();
    const semi = await insert(ctx, { home: null, away: ctx.c });
    const qf = await insert(ctx, { status: "played", hs: 2, as_: 1, next: semi, slot: "home" });
    await update(semi, "status = 'played', home_score = 1, away_score = 0");

    await svc((d) => d.query("delete from matches where id = $1", [qf]));
    expect(await row(semi)).toMatchObject({ home_team_id: ctx.a, winner_team_id: ctx.a });
  });
});
