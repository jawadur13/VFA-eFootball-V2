import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * findLevelClusters against a fake Supabase client: every read either answers
 * with rows or with an error, and a failed read must throw — never come back
 * as "no ties to decide".
 */
type Result = { data: unknown; error: { message: string } | null };

let tables: Record<string, Result>;
let rpcResult: Result;

function builder(table: string) {
  const self = {
    select: () => self,
    eq: () => self,
    neq: () => self,
    in: () => self,
    order: () => self,
    range: () => self,
    then: (resolve: (r: Result) => unknown, reject?: (e: unknown) => unknown) =>
      Promise.resolve(tables[table] ?? { data: [], error: null }).then(resolve, reject),
  };
  return self;
}

vi.mock("@/server/db", () => ({
  authedClient: async () => ({
    from: (table: string) => builder(table),
    rpc: async () => rpcResult,
  }),
}));

const { findLevelClusters } = await import("./tie-breaks");

const level = (team: string, standing: string, played = 3) => ({
  standing_id: standing,
  team_id: team,
  group_id: null,
  points: 4,
  adjustment: 0,
  total_points: 4,
  goal_diff: 1,
  goals_for: 3,
  h2h_pts: 0,
  played,
});

beforeEach(() => {
  tables = {
    competitions: { data: [{ id: "c1", name: "League", slug: "league" }], error: null },
    stages: { data: [{ id: "s1", competition_id: "c1", name: "League", order: 1 }], error: null },
    groups: { data: [], error: null },
    standings_overrides: { data: [], error: null },
    standings: {
      data: [
        { stage_id: "s1", team_id: "a", group_id: null, played: 3 },
        { stage_id: "s1", team_id: "b", group_id: null, played: 3 },
      ],
      error: null,
    },
    teams: {
      data: [
        { id: "a", name: "Alpha", logo_url: null },
        { id: "b", name: "Bravo", logo_url: null },
      ],
      error: null,
    },
  };
  rpcResult = { data: [level("a", "sa"), level("b", "sb")], error: null };
});

const FAILED = /Supabase read failed/;

describe("findLevelClusters", () => {
  it("finds a real tie", async () => {
    const clusters = await findLevelClusters("season");
    expect(clusters.map((c) => c.teams.map((t) => t.name))).toEqual([["Alpha", "Bravo"]]);
  });

  it("matches games played by club, so a rebuild between the two reads loses nothing", async () => {
    // stage_level_rows answered with ids the standings read no longer has.
    rpcResult = { data: [level("a", "new-a"), level("b", "new-b")], error: null };
    expect(await findLevelClusters("season")).toHaveLength(1);
  });

  it("leaves out clubs that have played nothing", async () => {
    tables.standings = {
      data: [
        { stage_id: "s1", team_id: "a", group_id: null, played: 0 },
        { stage_id: "s1", team_id: "b", group_id: null, played: 0 },
      ],
      error: null,
    };
    expect(await findLevelClusters("season")).toEqual([]);
  });

  for (const table of ["competitions", "stages", "groups", "standings_overrides", "standings", "teams"]) {
    it(`throws when the ${table} read fails`, async () => {
      tables[table] = { data: null, error: { message: "boom" } };
      await expect(findLevelClusters("season")).rejects.toThrow(FAILED);
    });
  }

  it("throws when stage_level_rows fails", async () => {
    rpcResult = { data: null, error: { message: "boom" } };
    await expect(findLevelClusters("season")).rejects.toThrow(FAILED);
  });
});
