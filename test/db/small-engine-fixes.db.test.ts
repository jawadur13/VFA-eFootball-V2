/**
 * Small engine fixes (plan Task 2.10, migration 0043):
 *   * vfa.internal_write is restored to what it was, not forced off;
 *   * the foreign-key columns the site filters on are indexed;
 *   * find_players keeps its result set and can use a trigram index;
 *   * a knockout tie and its two legs are created in one call;
 *   * an article's author is readable by an anonymous visitor.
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

async function one<T>(sql: string, params: unknown[] = []) {
  const { rows } = await db.query<T>(sql, params);
  return rows;
}

async function stageWith(type: "league" | "knockout", code = "VCC") {
  const [s] = await one<{ id: string }>("select id from seasons limit 1");
  const t = await one<{ id: string }>("select id from teams order by name limit 3");
  const [comp] = await one<{ id: string }>(
    `insert into competitions (season_id, code, name, slug, format)
     values ($1, $3::competition_code, 'Test', lower($3::text), $2::competition_format)
     on conflict (season_id, code) do update set name = excluded.name returning id`,
    [s.id, type === "knockout" ? "knockout" : "round_robin", code],
  );
  const [stage] = await one<{ id: string }>(
    "insert into stages (competition_id, name, type) values ($1, 'S', $2::stage_type) returning id",
    [comp.id, type],
  );
  return { comp: comp.id, stage: stage.id, a: t[0].id, b: t[1].id, c: t[2].id };
}

const svc = <T,>(fn: (d: PGlite) => Promise<T>) => as(db, { role: "service_role" }, fn);

const flagIn = async (d: PGlite) =>
  (
    await d.query<{ v: string | null }>("select current_setting('vfa.internal_write', true) as v")
  ).rows[0].v;

describe("vfa.internal_write is restored, not forced off", () => {
  it("rank_stage_standings leaves an outer 'on' on", async () => {
    const w = await stageWith("league");
    await svc(async (d) => {
      await d.exec("select set_config('vfa.internal_write', 'on', true)");
      await d.query("select rank_stage_standings($1)", [w.stage]);
      expect(await flagIn(d)).toBe("on");
    });
  });

  it("a result save -> advance chain leaves an outer 'on' on, and the advance really ran", async () => {
    const w = await stageWith("knockout");
    await svc(async (d) => {
      const { rows: m2 } = await d.query<{ id: string }>(
        `insert into matches (competition_id, stage_id, home_team_id, away_team_id)
         values ($1, $2, null, $3) returning id`,
        [w.comp, w.stage, w.c],
      );
      const { rows: m1 } = await d.query<{ id: string }>(
        `insert into matches (competition_id, stage_id, home_team_id, away_team_id, next_match_id, next_slot)
         values ($1, $2, $3, $4, $5, 'home') returning id`,
        [w.comp, w.stage, w.a, w.b, m2[0].id],
      );
      await d.exec("select set_config('vfa.internal_write', 'on', true)");
      await d.query(
        "update matches set status = 'played', home_score = 2, away_score = 1 where id = $1",
        [m1[0].id],
      );
      expect(await flagIn(d)).toBe("on");
      const { rows } = await d.query<{ home_team_id: string }>(
        "select home_team_id from matches where id = $1",
        [m2[0].id],
      );
      expect(rows[0].home_team_id).toBe(w.a);
    });
  });

  it("a league result (recompute -> rank) leaves it as it was, 'on' or unset", async () => {
    const w = await stageWith("league");
    const m = await svc(async (d) => {
      const { rows } = await d.query<{ id: string }>(
        `insert into matches (competition_id, stage_id, home_team_id, away_team_id)
         values ($1, $2, $3, $4) returning id`,
        [w.comp, w.stage, w.a, w.b],
      );
      return rows[0].id;
    });
    await svc(async (d) => {
      await d.exec("select set_config('vfa.internal_write', 'on', true)");
      await d.query(
        "update matches set status = 'played', home_score = 1, away_score = 0 where id = $1",
        [m],
      );
      expect(await flagIn(d)).toBe("on");
    });
    await svc(async (d) => {
      await d.query(
        "update matches set status = 'played', home_score = 3, away_score = 0 where id = $1",
        [m],
      );
      const { rows } = await d.query<{ n: number }>(
        "select count(*)::int as n from standings where stage_id = $1",
        [w.stage],
      );
      expect(rows[0].n).toBe(2);
      expect(await flagIn(d)).not.toBe("on");
    });
  });

  it("merge_players does not leave it on for the rest of the transaction", async () => {
    const [t] = await one<{ id: string }>("select id from teams order by name limit 1");
    const [k] = await one<{ id: string }>(
      "insert into players (team_id, name, position) values ($1, 'Keep', 'FW') returning id",
      [t.id],
    );
    const [l] = await one<{ id: string }>(
      "insert into players (team_id, name, position) values ($1, 'Lose', 'FW') returning id",
      [t.id],
    );
    const admin = await makeProfile(db, { role: "admin" });
    await grantCapability(db, admin, "players.manage");
    await as(db, { role: "authenticated", sub: admin }, async (d) => {
      await d.query("select merge_players($1, $2)", [k.id, l.id]);
      const { rows } = await d.query<{ on: boolean }>("select is_internal_write() as on");
      expect(rows[0].on).toBe(false);
    });
  });
});

describe("indexes on the columns the site filters by", () => {
  it.each([
    ["matches", "home_team_id"],
    ["matches", "away_team_id"],
    ["matches", "motm_player_id"],
    ["matches", "winner_team_id"],
    ["player_match_stats", "team_id"],
    ["competition_teams", "team_id"],
    ["standings", "team_id"],
  ])("%s(%s) leads an index", async (table, column) => {
    const rows = await one<{ indexdef: string }>(
      "select indexdef from pg_indexes where schemaname = 'public' and tablename = $1",
      [table],
    );
    const led = rows.some((r) => new RegExp(`\\(${column}[,)]`).test(r.indexdef));
    expect(led).toBe(true);
  });
});

describe("find_players", () => {
  async function seed() {
    const [t] = await one<{ id: string }>("select id from teams order by name limit 1");
    const names: [string, string | null][] = [
      ["Erling Haaland", null],
      ["Èrling Haaländ", "B"],
      ["Jose Gimenez", null],
      ["José Giménez", "Atletico"],
      ["Eduardo Camavinga", null],
      ["Haaland Junior", null],
      ["Mo Salah", null],
      ["Mohamed Salah", "Egypt"],
    ];
    for (const [name, dis] of names) {
      await db.query(
        "insert into players (team_id, name, position, disambiguator) values ($1, $2, 'FW', $3)",
        [t.id, name, dis],
      );
    }
  }

  /** The 0018 definition, verbatim, as an oracle for the result set. */
  const oracle = (term: string, limit: number) =>
    one<{ id: string; score: number }>(
      `with needle as (
         select regexp_replace(lower(public.immutable_unaccent(coalesce($1::text, ''))), '[^a-z0-9]', '', 'g') as key,
                coalesce($1::text, '') as raw
       )
       select p.id,
              case when n.key = '' then 0::real
                   when p.search_key = n.key then 1::real
                   when p.search_key like n.key || '%' then 0.9::real
                   else extensions.similarity(p.name, n.raw) end as score
       from players p, needle n
       where n.key <> ''
         and (p.search_key like '%' || n.key || '%' or extensions.similarity(p.name, n.raw) > 0.2)
       order by score desc, p.name
       limit greatest(1, least(coalesce($2::int, 20), 100))`,
      [term, limit],
    );

  it.each([
    ["haaland", 20],
    ["Èrling", 20],
    ["jose gimenez", 20],
    ["giménez", 20],
    ["salah", 1],
    ["camavigna", 20],
    ["", 20],
    ["zzzz", 20],
  ])("returns exactly what it did for %j (limit %i)", async (term, limit) => {
    await seed();
    const got = await one<{ id: string; score: number }>(
      "select id, score from find_players($1, $2)",
      [term, limit],
    );
    expect(got).toEqual(await oracle(term, limit));
  });

  it("can answer a substring search from a trigram index on search_key", async () => {
    await seed();
    await db.exec("set enable_seqscan = off");
    const plan = (
      await one<{ "QUERY PLAN": string }>(
        "explain select id from players where search_key like '%haaland%'",
      )
    )
      .map((r) => r["QUERY PLAN"])
      .join("\n");
    expect(plan).toMatch(/players_search_key_trgm/);
  });
});

describe("create_knockout_tie", () => {
  async function actor(...caps: string[]) {
    const id = await makeProfile(db, { role: "admin" });
    for (const c of caps) await grantCapability(db, id, c);
    return id;
  }

  it("creates a two-legged tie and both legs together, venues swapped in leg 2", async () => {
    const w = await stageWith("knockout");
    const id = await actor("fixtures.manage");
    const tie = await as(db, { role: "authenticated", sub: id }, async (d) => {
      const { rows } = await d.query<{ create_knockout_tie: string }>(
        "select create_knockout_tie($1, $2, $3, $4, null, true)",
        [w.comp, w.stage, w.a, w.b],
      );
      return rows[0].create_knockout_tie;
    });
    const legs = await one<{ leg: number; home_team_id: string }>(
      "select leg, home_team_id from matches where tie_id = $1 order by leg",
      [tie],
    );
    expect(legs).toEqual([
      { leg: 1, home_team_id: w.a },
      { leg: 2, home_team_id: w.b },
    ]);
    const [row] = await one<{ is_two_legged: boolean }>(
      "select is_two_legged from matches where id = $1",
      [tie],
    );
    expect(row.is_two_legged).toBe(true);
  });

  it("creates a single match with no legs", async () => {
    const w = await stageWith("knockout");
    const id = await actor("fixtures.manage");
    const tie = await as(db, { role: "authenticated", sub: id }, async (d) => {
      const { rows } = await d.query<{ create_knockout_tie: string }>(
        "select create_knockout_tie($1, $2, $3, $4, 'QF1', false)",
        [w.comp, w.stage, w.a, w.b],
      );
      return rows[0].create_knockout_tie;
    });
    const [n] = await one<{ n: number }>(
      "select count(*)::int as n from matches where tie_id = $1",
      [tie],
    );
    expect(n.n).toBe(0);
  });

  it("refuses without fixtures.manage, and leaves nothing behind", async () => {
    const w = await stageWith("knockout");
    const id = await actor("results.enter");
    await expect(
      as(db, { role: "authenticated", sub: id }, (d) =>
        d.query("select create_knockout_tie($1, $2, $3, $4, null, true)", [
          w.comp,
          w.stage,
          w.a,
          w.b,
        ]),
      ),
    ).rejects.toThrow(/permission/i);
    const [n] = await one<{ n: number }>("select count(*)::int as n from matches");
    expect(n.n).toBe(0);
  });

  it("refuses the same club on both sides", async () => {
    const w = await stageWith("knockout");
    const id = await actor("fixtures.manage");
    await expect(
      as(db, { role: "authenticated", sub: id }, (d) =>
        d.query("select create_knockout_tie($1, $2, $3, $3, null, true)", [w.comp, w.stage, w.a]),
      ),
    ).rejects.toThrow(/differ/i);
  });
});

describe("news_authors", () => {
  it("shows an anonymous visitor the author of a published article only", async () => {
    const author = await makeProfile(db, { role: "admin", displayName: "Rafid" });
    await db.query(
      `insert into news (title, slug, body, author_id, status, published_at)
       values ('Out', 'out', 'x', $1, 'published', now()), ('Draft', 'draft', 'x', $1, 'draft', null)`,
      [author],
    );
    const rows = await as(db, { role: "anon" }, async (d) => {
      const { rows } = await d.query<{ slug: string; display_name: string }>(
        "select slug, display_name from news_authors order by slug",
      );
      return rows;
    });
    expect(rows).toEqual([{ slug: "out", display_name: "Rafid" }]);
  });
});
