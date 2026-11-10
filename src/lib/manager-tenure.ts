/**
 * A manager's record over the seasons they held a club.
 *
 * `season_team_snapshots` says which seasons somebody had a club, not which
 * matches of it, so the unit here is the season: the club's record for every
 * season on file, plus the live season for the club they run now.
 */

export type TenureRecord = {
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
};

export type TenureSeason = {
  seasonNumber: number;
  competitionName: string;
  /** "champion" or "runner_up". */
  honour: string | null;
  record: TenureRecord;
};

export type TenureClub = {
  teamId: string;
  name: string;
  seasons: number[];
  current: boolean;
};

export type Tenure = {
  record: TenureRecord;
  /** Distinct club-seasons that have history rows behind them. */
  seasons: number;
  trophies: { seasonNumber: number; competitionName: string; clubName: string }[];
  runnersUp: number;
};

export function tenureRecord(
  clubs: TenureClub[],
  histories: Record<string, TenureSeason[] | undefined>,
  currentSeasonNumber: number | null,
): Tenure {
  const record: TenureRecord = { played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0 };
  const trophies: Tenure["trophies"] = [];
  let runnersUp = 0;
  let seasons = 0;

  for (const club of clubs) {
    const held = new Set(club.seasons);
    if (club.current && currentSeasonNumber !== null) held.add(currentSeasonNumber);
    const counted = new Set<number>();

    for (const row of histories[club.teamId] ?? []) {
      if (!held.has(row.seasonNumber)) continue;
      counted.add(row.seasonNumber);
      record.played += row.record.played;
      record.won += row.record.won;
      record.drawn += row.record.drawn;
      record.lost += row.record.lost;
      record.goalsFor += row.record.goalsFor;
      record.goalsAgainst += row.record.goalsAgainst;
      if (row.honour === "champion") {
        trophies.push({
          seasonNumber: row.seasonNumber,
          competitionName: row.competitionName,
          clubName: club.name,
        });
      } else if (row.honour === "runner_up") {
        runnersUp += 1;
      }
    }
    seasons += counted.size;
  }

  trophies.sort((a, b) => b.seasonNumber - a.seasonNumber);
  return { record, seasons, trophies, runnersUp };
}
