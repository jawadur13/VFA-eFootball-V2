import { describe, expect, it } from "vitest";
import { arrangements, assign } from "../../scripts/lib/goal-assign.mjs";

type Row = { player: string; goals: number };
type Placed = { places: number[]; certainty: string[]; ok: boolean };
const row = (player: string, goals: number): Row => ({ player, goals });

describe("dealing goal rows into a Gameweek's matches", () => {
  it("puts everything in the only match there was", () => {
    const rows = [row("a", 2), row("b", 1)];
    const { places, certainty, ok } = assign(rows, [3]);
    expect(places).toEqual([0, 0]);
    expect(certainty).toEqual(["only", "only"]);
    expect(ok).toBe(true);
  });

  it("says so when a single match does not add up", () => {
    // The club scored 5 and its players are credited with 3. Still placed —
    // there is nowhere else — but the caller is told it does not reconcile.
    expect(assign([row("a", 3)], [5]).ok).toBe(false);
  });

  it("is forced by the scoreline alone", () => {
    // 4 and 2. Only one way to split 4, 1, 1.
    const rows = [row("a", 4), row("b", 1), row("c", 1)];
    const { places, certainty } = assign(rows, [4, 2]);
    expect(places).toEqual([0, 1, 1]);
    expect(certainty).toEqual(["only", "only", "only"]);
  });

  it("is forced by one row per player per match, where the score is not enough", () => {
    /*
      Both matches finished 1–0, and the same player has two rows. By goals
      alone either row could go either way; because `player_match_stats` is
      unique on (match, player) they cannot share a match, so the pair is
      determined even though the two arrangements are mirror images.
    */
    const rows = [row("a", 1), row("a", 1)];
    const all = arrangements(rows, [1, 1]);
    expect(all).toHaveLength(2);
    for (const arrangement of all) expect(new Set(arrangement).size).toBe(2);
  });

  it("refuses to put one player in the same match twice", () => {
    // A single 2-goal match and one player with two 1-goal rows: impossible,
    // because that would be two rows for the same player in the same match.
    expect(arrangements([row("a", 1), row("a", 1)], [2])).toEqual([]);
  });

  it("marks a row chosen when the arrangements disagree about it", () => {
    // Two 1-goal matches and two different players with a goal each: either
    // could have been in either.
    const { certainty, ok } = assign([row("a", 1), row("b", 1)], [1, 1]);
    expect(ok).toBe(true);
    expect(certainty).toEqual(["chosen", "chosen"]);
  });

  it("marks the forced rows only, in a group that is partly forced", () => {
    /*
      Matches of 3 and 1. The 3-goal row can only be in the first, so it is
      forced; the two 1-goal rows can go either way round.
    */
    const rows = [row("a", 3), row("b", 1), row("c", 0)];
    const { places, certainty } = assign(rows, [3, 1]);
    expect(places[0]).toBe(0);
    expect(certainty[0]).toBe("only");
    expect(certainty.slice(1)).toContain("chosen");
  });

  it("still places the rows when nothing adds up, without exceeding a match", () => {
    /*
      The club scored 3 and 1 and its players are credited with 3 — a scorer
      the source never wrote down. `ok` is false so the caller can report the
      gap, but the rows are placed anyway: they are true, and dropping a whole
      club-week because one goal is missing would lose four real ones.
    */
    const rows = [row("a", 2), row("b", 1), row("c", 0)];
    const targets = [3, 1];
    const { ok, places, certainty } = assign(rows, targets) as Placed;

    expect(ok).toBe(false);
    expect(places.every((p: number) => p >= 0)).toBe(true);
    expect(certainty.every((c: string) => c === "chosen")).toBe(true);

    const credited = [0, 0];
    rows.forEach((r, i) => (credited[places[i]] += r.goals));
    expect(credited[0]).toBeLessThanOrEqual(targets[0]);
    expect(credited[1]).toBeLessThanOrEqual(targets[1]);
  });

  it("never puts a player on the same match twice, even in the fallback", () => {
    // Two rows for one player and a club that under-credited: they must still
    // land on different matches, or the unique key would reject them.
    const rows = [row("a", 1), row("a", 0)];
    const { places, ok } = assign(rows, [3, 1]);
    expect(ok).toBe(false);
    expect(places[0]).not.toBe(places[1]);
  });

  it("places assist-only rows too, and they occupy a player-match slot", () => {
    // Nobody scored; both rows are assists. Each still has to land on a match,
    // and the same player cannot take both.
    const all = arrangements([row("a", 0), row("a", 0)], [0, 0]);
    expect(all).toHaveLength(2);
    for (const arrangement of all) expect(new Set(arrangement).size).toBe(2);
  });

  it("gives the same answer twice for the same input", () => {
    // A re-run must not shuffle goals between matches.
    const rows = [row("a", 1), row("b", 1), row("c", 2)];
    const first = assign(rows, [2, 2]);
    const second = assign(rows, [2, 2]);
    expect(first.places).toEqual(second.places);
  });
});
