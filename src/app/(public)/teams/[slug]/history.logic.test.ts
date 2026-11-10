import { describe, expect, it } from "vitest";
import {
  defaultTeamTab,
  gameweekSpan,
  groupMatchesBySeason,
  previewSectionKey,
  resolveTeamTab,
  seasonSections,
  visibleTeamTabs,
  type HistoryMatch,
} from "./history.logic";

const TEAM = "t1";

function match(over: Partial<HistoryMatch>): HistoryMatch {
  return {
    id: "m",
    status: "played",
    homeTeamId: TEAM,
    awayTeamId: "t2",
    homeScore: 1,
    awayScore: 0,
    seasonNumber: 8,
    seasonName: "Season 8",
    seasonSlug: "season-8",
    ...over,
  };
}

describe("groupMatchesBySeason", () => {
  it("groups by season, newest first, with the club's W/D/L", () => {
    const groups = groupMatchesBySeason(
      [
        match({ id: "a", seasonNumber: 7, seasonName: "Season 7", homeScore: 2, awayScore: 0 }),
        match({ id: "b", seasonNumber: 8, homeScore: 0, awayScore: 3 }),
        match({ id: "c", seasonNumber: 8, homeScore: 1, awayScore: 1 }),
        match({ id: "d", seasonNumber: 8, homeTeamId: "t2", awayTeamId: TEAM, homeScore: 0, awayScore: 2 }),
      ],
      TEAM,
    );
    expect(groups.map((g) => g.seasonNumber)).toEqual([8, 7]);
    expect(groups[0].record).toEqual({ played: 3, won: 1, drawn: 1, lost: 1 });
    expect(groups[0].matches.map((m) => m.id)).toEqual(["b", "c", "d"]);
    expect(groups[1].record).toEqual({ played: 1, won: 1, drawn: 0, lost: 0 });
  });

  it("counts only played matches with scores toward the record", () => {
    const [group] = groupMatchesBySeason(
      [match({ id: "x", status: "scheduled", homeScore: null, awayScore: null }), match({ id: "y" })],
      TEAM,
    );
    expect(group.record.played).toBe(1);
    expect(group.matches).toHaveLength(2);
  });

  it("puts matches with no season in one trailing group", () => {
    const groups = groupMatchesBySeason(
      [match({ seasonNumber: null, seasonName: null, seasonSlug: null })],
      TEAM,
    );
    expect(groups).toHaveLength(1);
    expect(groups[0].seasonName).toBe("Earlier");
  });

  it("returns nothing for no matches", () => {
    expect(groupMatchesBySeason([], TEAM)).toEqual([]);
  });
});

describe("seasonSections", () => {
  const squad = (n: number) => ({ seasonNumber: n, seasonName: `Season ${n}`, players: [] });

  it("joins squads to the season's matches", () => {
    const groups = groupMatchesBySeason([match({ seasonNumber: 8 })], TEAM);
    const sections = seasonSections(groups, [squad(8)]);
    expect(sections).toHaveLength(1);
    expect(sections[0].squad?.seasonNumber).toBe(8);
    expect(sections[0].matches).toHaveLength(1);
  });

  it("keeps a season that has only a squad, newest first", () => {
    const groups = groupMatchesBySeason([match({ seasonNumber: 6 })], TEAM);
    const sections = seasonSections(groups, [squad(7)]);
    expect(sections.map((s) => s.seasonNumber)).toEqual([7, 6]);
    expect(sections[0].matches).toEqual([]);
    expect(sections[1].squad).toBeNull();
  });
});

describe("defaultTeamTab", () => {
  it("opens History in the off-season when there is history", () => {
    expect(defaultTeamTab({ seasonMatches: 0, hasHistory: true })).toBe("history");
  });
  it("opens Overview when the season has matches", () => {
    expect(defaultTeamTab({ seasonMatches: 5, hasHistory: true })).toBe("overview");
  });
  it("opens Overview when there is no history to show", () => {
    expect(defaultTeamTab({ seasonMatches: 0, hasHistory: false })).toBe("overview");
  });
});

describe("resolveTeamTab", () => {
  const visible = ["overview", "results"];
  it("keeps a visible tab", () => {
    expect(resolveTeamTab("results", visible, "overview")).toBe("results");
  });
  it("falls back when the tab is hidden or unknown", () => {
    expect(resolveTeamTab("squad", visible, "history")).toBe("history");
    expect(resolveTeamTab("nonsense", visible, "overview")).toBe("overview");
    expect(resolveTeamTab(undefined, visible, "overview")).toBe("overview");
  });
});

describe("visibleTeamTabs", () => {
  const base = { squad: 0, fixtures: 0, hasHistory: false, opponents: 0 };
  it("hides an empty Squad and Fixtures", () => {
    expect(visibleTeamTabs(base)).toEqual(["overview", "results"]);
  });
  it("shows everything that has content, in order", () => {
    expect(visibleTeamTabs({ squad: 20, fixtures: 3, hasHistory: true, opponents: 4 })).toEqual([
      "overview",
      "squad",
      "fixtures",
      "results",
      "history",
      "opponents",
    ]);
  });
});

describe("previewSectionKey", () => {
  it("is the newest section that has matches", () => {
    expect(
      previewSectionKey([
        { key: "9", matches: [] },
        { key: "8", matches: [1] },
        { key: "7", matches: [1, 2] },
      ]),
    ).toBe("8");
  });
  it("is null when no section has matches", () => {
    expect(previewSectionKey([{ key: "9", matches: [] }])).toBeNull();
  });
});

describe("gameweekSpan", () => {
  it("reads open-ended and closed spells", () => {
    expect(gameweekSpan(null, null)).toBeNull();
    expect(gameweekSpan(3, null)).toBe("from GW 3");
    expect(gameweekSpan(null, 7)).toBe("to GW 7");
    expect(gameweekSpan(3, 7)).toBe("GW 3–7");
  });
});
