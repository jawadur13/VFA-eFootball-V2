import { describe, expect, it } from "vitest";
import {
  STAT_MAX,
  clubGroups,
  filterSquad,
  outsideSquads,
  resultChecklist,
  saveOrder,
  saveSummary,
  splitSquads,
  startingLines,
  statFormFields,
  stepLine,
  tallyScorers,
  type SquadPlayer,
} from "./scorers";

const H = "home-team";
const A = "away-team";
const players: SquadPlayer[] = [
  { id: "p1", name: "Lionel Messi", team_id: H, team_name: "Home FC" },
  { id: "p2", name: "Kylian Mbappé", team_id: A, team_name: "Away FC" },
  { id: "p3", name: "Neymar", team_id: H, team_name: "Home FC" },
  { id: "p4", name: "Erling Haaland", team_id: A, team_name: "Away FC" },
];

describe("stepLine", () => {
  it("adds and takes away one", () => {
    expect(stepLine({ goals: 0, assists: 0 }, "goals", 1)).toEqual({ goals: 1, assists: 0 });
    expect(stepLine({ goals: 2, assists: 1 }, "assists", -1)).toEqual({ goals: 2, assists: 0 });
  });

  it("never goes below zero or above the ceiling", () => {
    expect(stepLine({ goals: 0, assists: 0 }, "goals", -1)).toEqual({ goals: 0, assists: 0 });
    expect(stepLine({ goals: STAT_MAX, assists: 0 }, "goals", 1).goals).toBe(STAT_MAX);
  });
});

describe("startingLines", () => {
  it("gives every player a line, saved values first", () => {
    expect(startingLines(players, { p3: { goals: 2, assists: 1 } })).toEqual({
      p1: { goals: 0, assists: 0 },
      p2: { goals: 0, assists: 0 },
      p3: { goals: 2, assists: 1 },
      p4: { goals: 0, assists: 0 },
    });
  });
});

describe("saveOrder", () => {
  it("saves falling goal counts before rising ones, otherwise in order", () => {
    const stored = { p1: { goals: 2, assists: 0 } };
    const values = {
      p1: { goals: 1, assists: 0 }, // down
      p2: { goals: 0, assists: 1 }, // goals unchanged
      p3: { goals: 1, assists: 0 }, // up
      p4: { goals: 1, assists: 0 }, // up
    };
    expect(saveOrder(["p3", "p2", "p1", "p4"], values, stored)).toEqual(["p1", "p2", "p3", "p4"]);
  });

  it("keeps the given order when nothing falls", () => {
    const values = { p1: { goals: 1, assists: 0 }, p3: { goals: 1, assists: 0 } };
    expect(saveOrder(["p3", "p1"], values, {})).toEqual(["p3", "p1"]);
  });
});

describe("statFormFields", () => {
  it("builds the keys savePlayerStat reads, zeros included", () => {
    expect(statFormFields("m1", "c1", players[0], { goals: 0, assists: 0 })).toEqual({
      match_id: "m1",
      competition_id: "c1",
      player_id: "p1",
      team_id: H,
      goals: "0",
      assists: "0",
    });
  });
});

describe("filterSquad", () => {
  it("matches part of a name, ignoring case and accents", () => {
    expect(filterSquad(players, "mbappe").map((p) => p.id)).toEqual(["p2"]);
    expect(filterSquad(players, "  NEY ").map((p) => p.id)).toEqual(["p3"]);
    expect(filterSquad(players, "")).toHaveLength(4);
    expect(filterSquad(players, "zzz")).toEqual([]);
  });
});

describe("splitSquads", () => {
  it("splits home from away and drops anyone else", () => {
    const { home, away } = splitSquads(
      [...players, { id: "x", name: "X", team_id: "other", team_name: "Other" }],
      H,
      A,
    );
    expect(home.map((p) => p.id)).toEqual(["p1", "p3"]);
    expect(away.map((p) => p.id)).toEqual(["p2", "p4"]);
  });
});

describe("outsideSquads", () => {
  it("lists saved rows for players missing from both squads, with the club they were filed under", () => {
    const stats = [
      { player_id: "p1", team_id: H, name: "Lionel Messi" },
      { player_id: "gone", team_id: A, name: "Old Striker" },
      { player_id: "ghost", team_id: H, name: null },
    ];
    const club = (id: string) => (id === H ? "Home FC" : "Away FC");
    expect(outsideSquads(stats, players, club)).toEqual([
      { id: "gone", name: "Old Striker", team_id: A, team_name: "Away FC" },
      { id: "ghost", name: "Unknown player", team_id: H, team_name: "Home FC" },
    ]);
  });

  it("counts their goals in the tally, so it agrees with what is saved", () => {
    const others = [{ id: "gone", name: "Old Striker", team_id: A, team_name: "Away FC" }];
    const tally = tallyScorers({
      lines: { p1: { goals: 2, assists: 0 }, gone: { goals: 1, assists: 1 } },
      players: [...players, ...others],
      homeTeamId: H,
      awayTeamId: A,
      homeName: "Home FC",
      awayName: "Away FC",
      homeScore: 2,
      awayScore: 1,
    });
    expect(tally).toMatchObject({ homeGoals: 2, awayGoals: 1, assists: 1, warnings: [] });
  });
});

describe("clubGroups", () => {
  it("puts the given clubs first, each with its players", () => {
    const groups = clubGroups(players, [H, A]);
    expect(groups.map((g) => [g.teamName, g.players.map((p) => p.id)])).toEqual([
      ["Home FC", ["p1", "p3"]],
      ["Away FC", ["p2", "p4"]],
    ]);
    expect(clubGroups(players, [A, H])[0].teamName).toBe("Away FC");
  });

  it("drops an empty club and keeps an unexpected one", () => {
    const groups = clubGroups(
      [{ id: "x", name: "X", team_id: "other", team_name: "Other" }],
      [H, A],
    );
    expect(groups.map((g) => g.teamName)).toEqual(["Other"]);
  });
});

describe("tallyScorers", () => {
  const base = {
    players,
    homeTeamId: H,
    awayTeamId: A,
    homeName: "Home FC",
    awayName: "Away FC",
    homeScore: 2,
    awayScore: 1,
  };

  it("adds goals per club and agrees with the score", () => {
    const tally = tallyScorers({
      ...base,
      lines: {
        p1: { goals: 2, assists: 0 },
        p3: { goals: 0, assists: 2 },
        p4: { goals: 1, assists: 0 },
      },
    });
    expect(tally).toMatchObject({
      homeGoals: 2,
      awayGoals: 1,
      goals: 3,
      assists: 2,
      expected: 3,
      scorers: 3,
      warnings: [],
    });
  });

  it("warns, per club, when the scorers disagree with the score", () => {
    const tally = tallyScorers({
      ...base,
      lines: { p1: { goals: 1, assists: 0 }, p2: { goals: 2, assists: 0 } },
    });
    expect(tally.warnings).toEqual([
      "Home FC scored 2 goals; 1 goal given to scorers so far.",
      "Away FC scored 1 goal, but 2 goals are given to scorers.",
    ]);
  });

  it("has nothing to check against without a score", () => {
    const tally = tallyScorers({ ...base, homeScore: null, awayScore: null, lines: {} });
    expect(tally.expected).toBeNull();
    expect(tally.warnings).toEqual([]);
  });
});

describe("resultChecklist", () => {
  it("ticks a played score and counts scorers against it", () => {
    expect(
      resultChecklist({ status: "played", homeScore: 2, awayScore: 1, motm: true, goalsRecorded: 3 }),
    ).toEqual({ score: true, motm: true, goals: 3, total: 3, scorersDone: true });
  });

  it("does not tick a score on a match that is still scheduled", () => {
    const list = resultChecklist({
      status: "scheduled",
      homeScore: 2,
      awayScore: 1,
      motm: false,
      goalsRecorded: 0,
    });
    expect(list.score).toBe(false);
    expect(list.total).toBeNull();
    expect(list.scorersDone).toBe(false);
  });

  it("counts a goalless draw as done with no scorers", () => {
    expect(
      resultChecklist({ status: "played", homeScore: 0, awayScore: 0, motm: false, goalsRecorded: 0 })
        .scorersDone,
    ).toBe(true);
  });
});

describe("saveSummary", () => {
  it("says how many saved", () => {
    expect(
      saveSummary([
        { name: "A", error: null },
        { name: "B", error: null },
        { name: "C", error: null },
      ]),
    ).toEqual({ ok: true, message: "Saved 3 scorers" });
    expect(saveSummary([{ name: "A", error: null }]).message).toBe("Saved 1 scorer");
  });

  it("names what failed and why", () => {
    expect(
      saveSummary([
        { name: "A", error: null },
        { name: "B", error: null },
        { name: "Messi", error: "Too many goals." },
      ]),
    ).toEqual({ ok: false, message: "Saved 2 of 3 — 1 failed: Messi: Too many goals." });
  });
});
