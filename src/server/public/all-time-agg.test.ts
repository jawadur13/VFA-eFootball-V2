import { describe, it, expect } from "vitest";
import { allTimeLeaders, type AllTimeStatRow, type MotmRow } from "./all-time-agg";

const club = (name: string) => ({ id: name, name, slug: name.toLowerCase(), logo_url: null });

const row = (
  player_id: string,
  name: string,
  goals: number,
  assists: number,
  team: string,
  extra: Partial<AllTimeStatRow> = {},
): AllTimeStatRow => ({
  player_id,
  goals,
  assists,
  players: { name },
  teams: club(team),
  ...extra,
});

const motm = (id: string, name: string, team: string | null = null): MotmRow => ({
  motm_player_id: id,
  motm: { name, teams: team ? club(team) : null },
});

const season = (number: number) => ({
  competitions: {
    seasons: { name: `Season 0${number}`, slug: `season-0${number}`, number },
  },
});

describe("allTimeLeaders", () => {
  it("adds a player's seasons together and ranks level players level", () => {
    const out = allTimeLeaders(
      [
        row("torres", "Fernando Torres", 30, 5, "Vengeance", season(8)),
        row("torres", "Fernando Torres", 15, 18, "Vengeance", season(8)),
        row("zlatan", "Zlatan Ibrahimović", 40, 10, "Mystic", season(8)),
        row("zlatan", "Zlatan Ibrahimović", 5, 6, "Invincible", season(9)),
        row("osimhen", "Victor Osimhen", 41, 20, "NR Elite", season(9)),
      ],
      [],
    );
    expect(out.goals.map((r) => [r.rank, r.playerName, r.goals])).toEqual([
      [1, "Fernando Torres", 45],
      [1, "Zlatan Ibrahimović", 45],
      [3, "Victor Osimhen", 41],
    ]);
    expect(out.assists.map((r) => [r.rank, r.playerId, r.assists])).toEqual([
      [1, "torres", 23],
      [2, "osimhen", 20],
      [3, "zlatan", 16],
    ]);
  });

  it("breaks a tie on the other stat before the name", () => {
    const out = allTimeLeaders(
      [row("a", "Aaron", 5, 1, "A"), row("b", "Zed", 5, 4, "B")],
      [],
    );
    expect(out.goals.map((r) => [r.rank, r.playerName])).toEqual([
      [1, "Zed"],
      [1, "Aaron"],
    ]);
  });

  it("lists a player under the club they scored or assisted for most", () => {
    const out = allTimeLeaders(
      [
        row("z", "Zlatan", 1, 0, "Mystic"),
        row("z", "Zlatan", 1, 0, "Mystic"),
        row("z", "Zlatan", 1, 0, "Invincible"),
      ],
      [],
    );
    expect(out.goals[0].teamName).toBe("Mystic");
  });

  it("settles a club tie by date, not by Gameweek number across seasons", () => {
    // Season 08 Gameweek 17 is a higher number than Season 09 Gameweek 3,
    // but it is the older match.
    const out = allTimeLeaders(
      [
        row("p", "Player", 1, 0, "OldClub", {
          matches: { created_at: "2026-06-01T00:00:00Z", gameweeks: { number: 17 } },
        }),
        row("p", "Player", 1, 0, "NewClub", {
          matches: { created_at: "2026-12-01T00:00:00Z", gameweeks: { number: 3 } },
        }),
      ],
      [],
    );
    expect(out.goals[0].teamName).toBe("NewClub");
  });

  it("counts man of the match awards, including a player with no goals or assists", () => {
    const out = allTimeLeaders(
      [row("t", "Torres", 3, 1, "Vengeance")],
      [
        motm("t", "Torres", "Beast Era"),
        motm("t", "Torres", "Beast Era"),
        motm("gk", "Buffon", "NR Elite"),
        { motm_player_id: null, motm: null },
      ],
    );
    expect(out.motm.map((r) => [r.rank, r.playerName, r.motm, r.teamName])).toEqual([
      // Torres keeps the club his stats were made for, not where he is now.
      [1, "Torres", 2, "Vengeance"],
      // Buffon has no stat rows, so his club is the one he is at.
      [2, "Buffon", 1, "NR Elite"],
    ]);
    expect(out.goals.map((r) => r.playerName)).toEqual(["Torres"]);
  });

  it("leaves a player off a list they have none of, and cuts at the limit", () => {
    const out = allTimeLeaders(
      [
        row("a", "A", 3, 0, "X"),
        row("b", "B", 2, 0, "X"),
        row("c", "C", 1, 0, "X"),
        row("d", "D", 0, 2, "X"),
      ],
      [],
      2,
    );
    expect(out.goals.map((r) => r.playerId)).toEqual(["a", "b"]);
    expect(out.assists.map((r) => r.playerId)).toEqual(["d"]);
    expect(out.motm).toEqual([]);
  });

  it("names the first season with scorers on record", () => {
    const out = allTimeLeaders(
      [row("a", "A", 1, 0, "X", season(9)), row("b", "B", 1, 0, "X", season(8))],
      [],
    );
    expect(out.since).toEqual({ name: "Season 08", slug: "season-08", number: 8 });
    expect(allTimeLeaders([], []).since).toBeNull();
  });
});
