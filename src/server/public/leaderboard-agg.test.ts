import { describe, it, expect } from "vitest";
import { aggregateLeaderboard, type StatRow } from "./leaderboard-agg";

const row = (
  player_id: string,
  name: string,
  goals: number,
  assists: number,
  team = "T1",
): StatRow => ({
  player_id,
  goals,
  assists,
  players: { name },
  teams: { name: team, slug: team.toLowerCase(), logo_url: null },
});

/** The aggregation getLeaderboard used before paging, kept as the oracle. */
function legacy(data: StatRow[], metric: "goals" | "assists" | "involvement", limit = 50) {
  const totals = new Map<string, { id: string; name: string; goals: number; assists: number; involvement: number }>();
  for (const r of data) {
    const e = totals.get(r.player_id);
    if (e) {
      e.goals += r.goals;
      e.assists += r.assists;
      e.involvement += r.goals + r.assists;
      continue;
    }
    totals.set(r.player_id, {
      id: r.player_id,
      name: r.players?.name ?? "—",
      goals: r.goals,
      assists: r.assists,
      involvement: r.goals + r.assists,
    });
  }
  return [...totals.values()]
    .filter((r) => r[metric] > 0)
    .sort((a, b) => b[metric] - a[metric] || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map((r) => [r.id, r.goals, r.assists, r.involvement]);
}

describe("aggregateLeaderboard", () => {
  it("sums a player across rows and ranks by metric then name", () => {
    const rows = [
      row("a", "Zlatan", 2, 0),
      row("b", "Torres", 3, 1),
      row("a", "Zlatan", 1, 2),
      row("c", "Amad", 3, 0),
      row("d", "Nobody", 0, 0),
    ];
    const out = aggregateLeaderboard(rows, "goals", 50);
    expect(out.map((r) => [r.playerId, r.goals, r.assists, r.involvement])).toEqual([
      ["c", 3, 0, 3],
      ["b", 3, 1, 4],
      ["a", 3, 2, 5],
    ]);
  });

  it("is exact past 1000 rows and matches the legacy aggregation", () => {
    const rows: StatRow[] = [];
    for (let i = 0; i < 2500; i++) {
      const p = i % 120;
      rows.push(row(`p${p}`, `Player ${String(p).padStart(3, "0")}`, (i * 7) % 4, (i * 3) % 3));
    }
    for (const metric of ["goals", "assists", "involvement"] as const) {
      const got = aggregateLeaderboard(rows, metric, 50).map((r) => [
        r.playerId,
        r.goals,
        r.assists,
        r.involvement,
      ]);
      expect(got).toEqual(legacy(rows, metric, 50));
    }
  });

  it("totals a player's goals in a combined season (Torres 36 + 9)", () => {
    const rows = [row("t", "Fernando Torres", 36, 0, "VPL"), row("t", "Fernando Torres", 9, 0, "VCL")];
    expect(aggregateLeaderboard(rows, "goals", 5)[0]).toMatchObject({ playerId: "t", goals: 45 });
  });

  it("respects the limit and falls back to dashes for missing joins", () => {
    const rows = [row("a", "A", 1, 0), { player_id: "b", goals: 2, assists: 0, players: null, teams: null } as StatRow];
    const out = aggregateLeaderboard(rows, "goals", 1);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ playerId: "b", playerName: "—", teamName: "—", teamSlug: null });
  });
});

describe("aggregateLeaderboard: a transferred player's club", () => {
  const at = (
    player: string,
    team: string,
    created: string,
    gw: number | null = null,
  ): StatRow => ({
    ...row(player, "Mover", 1, 0, team),
    matches: { created_at: created, gameweeks: gw === null ? null : { number: gw } },
  });

  it("shows the club with the most appearances, whatever order the rows arrive in", () => {
    const rows = [
      at("p", "Old", "2026-01-01", 1),
      at("p", "New", "2026-02-01", 5),
      at("p", "Old", "2026-01-08", 2),
      at("p", "Old", "2026-01-15", 3),
      at("p", "New", "2026-02-08", 6),
    ];
    expect(aggregateLeaderboard(rows, "goals", 5)[0].teamName).toBe("Old");
    expect(aggregateLeaderboard([...rows].reverse(), "goals", 5)[0].teamName).toBe("Old");
  });

  it("breaks a tie by the club of the most recent appearance", () => {
    const rows = [at("p", "Old", "2026-01-01", 1), at("p", "New", "2026-02-01", 5)];
    expect(aggregateLeaderboard(rows, "goals", 5)[0].teamName).toBe("New");
    expect(aggregateLeaderboard([...rows].reverse(), "goals", 5)[0].teamName).toBe("New");
  });

  it("uses match creation to order two appearances with no Gameweek", () => {
    const rows = [at("p", "New", "2026-02-01"), at("p", "Old", "2026-01-01")];
    expect(aggregateLeaderboard(rows, "goals", 5)[0].teamName).toBe("New");
  });
});
