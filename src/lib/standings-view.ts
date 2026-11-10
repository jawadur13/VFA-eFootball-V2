import type { Outcome } from "@/lib/competitions";
import { formRuns, type FormMatch } from "@/lib/form-guide";

/**
 * The pure half of the public standings: shaping database rows into tables,
 * keying them, and ranking clubs by recent form. Nothing here reads the
 * database, so it is testable on its own; `server/public/standings.ts` does the
 * fetching and calls these.
 */

/** Points an admin docked or awarded, and why. */
export type Adjustment = {
  teamId: string;
  teamName: string;
  points: number;
  reason: string;
};

export type StandingRow = {
  rank: number | null;
  teamId: string;
  teamName: string;
  /** The club's short name or code, for a column too narrow for the full name. */
  teamShort: string;
  teamSlug: string | null;
  teamLogo: string | null;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  /** Earned on the pitch. */
  points: number;
  /** Docked or awarded by an admin — zero for almost every club. */
  adjustment: number;
  /** What the table is ranked on, and what the Pts column shows. */
  totalPoints: number;
  form: Outcome[];
};

export type StandingQueryRow = {
  team_id: string;
  rank: number | null;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goals_for: number;
  goals_against: number;
  goal_diff: number | null;
  points: number;
  adjustment: number;
  total_points: number | null;
  teams: { name: string; short_name?: string | null; slug: string | null; logo_url: string | null } | null;
};

export type StandingTable = {
  label: string;
  rows: StandingRow[];
  adjustments: Adjustment[];
};

/** Stable key for one table: a stage, or one group inside it. */
export function tableKey(stageId: string, groupId: string | null): string {
  return `${stageId}|${groupId ?? ""}`;
}

export function toStandingRow(
  row: StandingQueryRow,
  form: Map<string, Outcome[]>,
): StandingRow {
  return {
    rank: row.rank,
    teamId: row.team_id,
    teamName: row.teams?.name ?? "—",
    teamShort: row.teams?.short_name || row.teams?.name || "—",
    teamSlug: row.teams?.slug ?? null,
    teamLogo: row.teams?.logo_url ?? null,
    played: row.played,
    won: row.won,
    drawn: row.drawn,
    lost: row.lost,
    goalsFor: row.goals_for,
    goalsAgainst: row.goals_against,
    goalDiff: row.goal_diff ?? 0,
    points: row.points,
    adjustment: row.adjustment,
    totalPoints: row.total_points ?? row.points,
    form: form.get(row.team_id) ?? [],
  };
}

/** Last five results per club, most recent last. */
export function lastFiveForm(played: FormMatch[]): Map<string, Outcome[]> {
  const form = formRuns(played);
  for (const [team, list] of form) form.set(team, list.slice(-5));
  return form;
}

/** Group adjustment rows by the table they belong to. */
export function groupAdjustments(
  rows: {
    stage_id: string;
    group_id: string | null;
    team_id: string;
    points: number;
    reason: string;
    teams: { name: string } | null;
  }[],
): Map<string, Adjustment[]> {
  const byTable = new Map<string, Adjustment[]>();
  for (const row of rows) {
    const key = tableKey(row.stage_id, row.group_id);
    const list = byTable.get(key) ?? [];
    list.push({
      teamId: row.team_id,
      teamName: row.teams?.name ?? "—",
      points: row.points,
      reason: row.reason,
    });
    byTable.set(key, list);
  }
  return byTable;
}

/** Lay stages and groups out as labelled tables, one per stage or group. */
export function layoutTables(
  stages: {
    id: string;
    name: string;
    groups: { id: string; name: string; order: number }[] | null;
  }[],
  rowsByTable: Map<string, StandingRow[]>,
  adjustments: Map<string, Adjustment[]>,
): StandingTable[] {
  const tables: StandingTable[] = [];
  for (const stage of stages) {
    const groups = [...(stage.groups ?? [])].sort((a, b) => a.order - b.order);
    if (groups.length > 0) {
      for (const group of groups) {
        const key = tableKey(stage.id, group.id);
        tables.push({
          label: `${stage.name} — ${group.name}`,
          rows: rowsByTable.get(key) ?? [],
          adjustments: adjustments.get(key) ?? [],
        });
      }
    } else {
      const key = tableKey(stage.id, null);
      tables.push({
        label: stages.length > 1 ? stage.name : "Standings",
        rows: rowsByTable.get(key) ?? [],
        adjustments: adjustments.get(key) ?? [],
      });
    }
  }
  return tables;
}

export type SeasonForm = {
  teamId: string;
  teamName: string;
  teamSlug: string | null;
  teamLogo: string | null;
  /** Most recent last, at most five. */
  form: Outcome[];
  /** Wins minus losses over that run — what "hot" and "cold" are ranked on. */
  momentum: number;
};

export type FormClub = { name: string; slug: string; logo_url: string | null };

/** Rank clubs by momentum, ties split by how recently they last won. */
export function rankSeasonForm(
  played: FormMatch[],
  clubs: Map<string, FormClub | null>,
): SeasonForm[] {
  const runs = formRuns(played);
  const rows: SeasonForm[] = [];
  for (const [teamId, run] of runs) {
    const form = run.slice(-5);
    const club = clubs.get(teamId);
    rows.push({
      teamId,
      teamName: club?.name ?? "Unknown club",
      teamSlug: club?.slug ?? null,
      teamLogo: club?.logo_url ?? null,
      form,
      momentum:
        form.filter((o) => o === "W").length - form.filter((o) => o === "L").length,
    });
  }

  return rows.sort((a, b) => {
    if (b.momentum !== a.momentum) return b.momentum - a.momentum;
    // Same momentum: the club that won most recently is the hotter of the two.
    const lastWin = (row: SeasonForm) => row.form.lastIndexOf("W");
    return lastWin(b) - lastWin(a);
  });
}
