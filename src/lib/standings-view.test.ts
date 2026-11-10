import { describe, expect, it } from "vitest";
import {
  groupAdjustments,
  lastFiveForm,
  layoutTables,
  rankSeasonForm,
  tableKey,
  toStandingRow,
  type StandingQueryRow,
  type StandingRow,
} from "@/lib/standings-view";
import type { FormMatch } from "@/lib/form-guide";

const query = (over: Partial<StandingQueryRow> = {}): StandingQueryRow => ({
  team_id: "t1",
  rank: 1,
  played: 3,
  won: 2,
  drawn: 1,
  lost: 0,
  goals_for: 5,
  goals_against: 2,
  goal_diff: 3,
  points: 7,
  adjustment: 0,
  total_points: 7,
  teams: { name: "Alpha", slug: "alpha", logo_url: "a.png" },
  ...over,
});

let clock = 0;
const match = (
  home: string,
  away: string,
  hs: number,
  as: number,
  gw: number,
): FormMatch => ({
  homeTeamId: home,
  awayTeamId: away,
  homeScore: hs,
  awayScore: as,
  competitionCode: "VPL",
  gameweekNumber: gw,
  roundNumber: null,
  createdAt: new Date(2026, 0, 1, 0, 0, clock++).toISOString(),
  homeName: home,
});

describe("tableKey", () => {
  it("separates a stage from each of its groups", () => {
    expect(tableKey("s", null)).toBe("s|");
    expect(tableKey("s", "g")).toBe("s|g");
  });
});

describe("toStandingRow", () => {
  it("uses the short name, and falls back to the full name when it is missing or empty", () => {
    const form = new Map();
    const short = (short_name: string | null | undefined) =>
      toStandingRow(
        query({ teams: { name: "Alpha FC", short_name, slug: "alpha", logo_url: null } }),
        form,
      ).teamShort;
    expect(short("ALP")).toBe("ALP");
    expect(short(null)).toBe("Alpha FC");
    expect(short("")).toBe("Alpha FC");
    expect(short(undefined)).toBe("Alpha FC");
  });

  it("maps columns and attaches the club's form", () => {
    const row = toStandingRow(query(), new Map([["t1", ["W", "D"]]]));
    expect(row).toMatchObject({
      teamName: "Alpha",
      teamSlug: "alpha",
      teamLogo: "a.png",
      goalsFor: 5,
      goalsAgainst: 2,
      goalDiff: 3,
      totalPoints: 7,
      form: ["W", "D"],
    });
  });

  it("falls back for a missing club, goal difference and total", () => {
    const row = toStandingRow(
      query({ teams: null, goal_diff: null, total_points: null, points: 4 }),
      new Map(),
    );
    expect(row.teamName).toBe("—");
    expect(row.teamSlug).toBeNull();
    expect(row.goalDiff).toBe(0);
    expect(row.totalPoints).toBe(4);
    expect(row.form).toEqual([]);
  });

  it("keeps a docked total rather than the pitch points", () => {
    const row = toStandingRow(
      query({ points: 7, adjustment: -3, total_points: 4 }),
      new Map(),
    );
    expect(row.points).toBe(7);
    expect(row.totalPoints).toBe(4);
  });
});

describe("lastFiveForm", () => {
  it("keeps only the five most recent results, newest last", () => {
    const games = [1, 2, 3, 4, 5, 6, 7].map((gw) =>
      match("a", "b", gw === 1 ? 0 : 1, 0, gw),
    );
    const form = lastFiveForm(games);
    expect(form.get("a")).toEqual(["W", "W", "W", "W", "W"]);
    expect(form.get("b")).toEqual(["L", "L", "L", "L", "L"]);
  });
});

describe("groupAdjustments", () => {
  it("groups by stage and group, keeping the order given", () => {
    const grouped = groupAdjustments([
      { stage_id: "s", group_id: null, team_id: "a", points: -3, reason: "r1", teams: { name: "A" } },
      { stage_id: "s", group_id: "g", team_id: "b", points: 1, reason: "r2", teams: null },
      { stage_id: "s", group_id: null, team_id: "c", points: -1, reason: "r3", teams: { name: "C" } },
    ]);
    expect(grouped.get("s|")?.map((a) => a.teamId)).toEqual(["a", "c"]);
    expect(grouped.get("s|g")).toEqual([
      { teamId: "b", teamName: "—", points: 1, reason: "r2" },
    ]);
  });
});

describe("layoutTables", () => {
  const rows = (id: string): StandingRow[] => [
    toStandingRow(query({ team_id: id }), new Map()),
  ];

  it("calls a lone ungrouped stage simply Standings", () => {
    const tables = layoutTables(
      [{ id: "s1", name: "League", groups: [] }],
      new Map([["s1|", rows("a")]]),
      new Map(),
    );
    expect(tables.map((t) => t.label)).toEqual(["Standings"]);
    expect(tables[0].rows).toHaveLength(1);
  });

  it("names each stage when there are several", () => {
    const tables = layoutTables(
      [
        { id: "s1", name: "League phase", groups: null },
        { id: "s2", name: "Play-offs", groups: null },
      ],
      new Map(),
      new Map(),
    );
    expect(tables.map((t) => t.label)).toEqual(["League phase", "Play-offs"]);
    expect(tables[0].rows).toEqual([]);
  });

  it("makes one table per group, in group order, with its own adjustments", () => {
    const adj = groupAdjustments([
      { stage_id: "s1", group_id: "gB", team_id: "x", points: -3, reason: "late", teams: { name: "X" } },
    ]);
    const tables = layoutTables(
      [
        {
          id: "s1",
          name: "Groups",
          groups: [
            { id: "gB", name: "Group B", order: 2 },
            { id: "gA", name: "Group A", order: 1 },
          ],
        },
      ],
      new Map([["s1|gA", rows("a")], ["s1|gB", rows("b")]]),
      adj,
    );
    expect(tables.map((t) => t.label)).toEqual(["Groups — Group A", "Groups — Group B"]);
    expect(tables[0].adjustments).toEqual([]);
    expect(tables[1].adjustments).toHaveLength(1);
    expect(tables[1].rows[0].teamId).toBe("b");
  });
});

describe("rankSeasonForm", () => {
  const clubs = new Map([
    ["a", { name: "Alpha", slug: "alpha", logo_url: null }],
    ["b", { name: "Beta", slug: "beta", logo_url: null }],
  ]);

  it("ranks the club on a winning run above the one on a losing run", () => {
    const rows = rankSeasonForm(
      [match("a", "b", 2, 0, 1), match("a", "b", 1, 0, 2)],
      clubs,
    );
    expect(rows.map((r) => r.teamId)).toEqual(["a", "b"]);
    expect(rows[0].momentum).toBe(2);
    expect(rows[1].momentum).toBe(-2);
  });

  it("splits equal momentum by the more recent win", () => {
    // a: W then L (last win index 0); b: L then W (last win index 1).
    const rows = rankSeasonForm(
      [match("a", "b", 1, 0, 1), match("b", "a", 1, 0, 2)],
      clubs,
    );
    expect(rows.map((r) => r.teamId)).toEqual(["b", "a"]);
  });

  it("names a club it has no record of", () => {
    const [row] = rankSeasonForm([match("zz", "yy", 1, 0, 1)], new Map());
    expect(row.teamName).toBe("Unknown club");
    expect(row.teamSlug).toBeNull();
  });
});
