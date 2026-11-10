import "server-only";

import { must } from "@/server/public/must";

import { cacheLife, cacheTag } from "next/cache";
import { TAG } from "@/server/cache";

import { publicClient } from "@/server/db";
import type { Database } from "@/lib/database.types";

/**
 * The honours board (D16/D39).
 *
 * Awards are written once, at season close, with the club or player name as it
 * was that season — so a rename or a transfer never rewrites history. The live
 * rows are joined only to link the name to a page that still exists.
 */

type AwardKind = Database["public"]["Enums"]["award_kind"];
type Code = Database["public"]["Enums"]["competition_code"];

export type Honour = {
  kind: AwardKind;
  subjectName: string;
  value: number | null;
  teamId: string | null;
  teamSlug: string | null;
  /** The club's crest today; the name above is the one it carried then. */
  teamLogo: string | null;
  playerId: string | null;
  /** The player's photo today, when they have one. */
  playerPhoto: string | null;
  seasonNumber: number;
  seasonName: string;
  seasonSlug: string;
  competitionId: string | null;
  competitionName: string | null;
  competitionCode: Code | null;
  competitionSlug: string | null;
};

export type CompetitionHonours = {
  competitionId: string | null;
  competitionName: string;
  competitionCode: Code | null;
  competitionSlug: string | null;
  champion: Honour | null;
  runnerUp: Honour | null;
  topScorers: Honour[];
  topAssisters: Honour[];
};

export type SeasonHonours = {
  seasonNumber: number;
  seasonName: string;
  seasonSlug: string;
  competitions: CompetitionHonours[];
};

/** Display order of the four competitions; the combined award sorts last. */
const CODE_ORDER: Record<Code, number> = { VPL: 1, VCL: 2, VCC: 3, VSS: 4 };

const SELECT =
  "kind, subject_name, value, team_id, player_id, seasons(number, name, slug), competitions(id, name, code, slug), teams(slug, logo_url), players(photo_url)";

type Row = {
  kind: AwardKind;
  subject_name: string;
  value: number | null;
  team_id: string | null;
  player_id: string | null;
  seasons: { number: number; name: string; slug: string } | null;
  competitions: { id: string; name: string; code: Code; slug: string } | null;
  teams: { slug: string; logo_url: string | null } | null;
  players: { photo_url: string | null } | null;
};

function toHonour(row: Row): Honour {
  return {
    kind: row.kind,
    subjectName: row.subject_name,
    value: row.value,
    teamId: row.team_id,
    teamSlug: row.teams?.slug ?? null,
    teamLogo: row.teams?.logo_url ?? null,
    playerId: row.player_id,
    playerPhoto: row.players?.photo_url ?? null,
    seasonNumber: row.seasons?.number ?? 0,
    seasonName: row.seasons?.name ?? "—",
    seasonSlug: row.seasons?.slug ?? "",
    competitionId: row.competitions?.id ?? null,
    competitionName: row.competitions?.name ?? null,
    competitionCode: row.competitions?.code ?? null,
    competitionSlug: row.competitions?.slug ?? null,
  };
}

async function allHonours(): Promise<Honour[]> {
  const supabase = publicClient();
  const data = must(await supabase.from("season_awards").select(SELECT));
  return ((data ?? []) as Row[]).map(toHonour);
}

/** Every closed season, newest first, grouped by competition. */
export async function listSeasonHonours(): Promise<SeasonHonours[]> {
  "use cache";
  cacheLife("days");
  // The crest and photo on each card are today's, so a club or player edit expires it too.
  cacheTag(TAG.honours, TAG.teams, TAG.players);
  const honours = await allHonours();
  const seasons = new Map<string, SeasonHonours>();

  for (const honour of honours) {
    const season = seasons.get(honour.seasonSlug) ?? {
      seasonNumber: honour.seasonNumber,
      seasonName: honour.seasonName,
      seasonSlug: honour.seasonSlug,
      competitions: [],
    };

    const key = honour.competitionId;
    let bucket = season.competitions.find((c) => c.competitionId === key);
    if (!bucket) {
      bucket = {
        competitionId: key,
        // A null competition is the season-wide award (D49).
        competitionName: honour.competitionName ?? "Across the season",
        competitionCode: honour.competitionCode,
        competitionSlug: honour.competitionSlug,
        champion: null,
        runnerUp: null,
        topScorers: [],
        topAssisters: [],
      };
      season.competitions.push(bucket);
    }

    if (honour.kind === "champion") bucket.champion = honour;
    else if (honour.kind === "runner_up") bucket.runnerUp = honour;
    else if (honour.kind === "top_scorer") bucket.topScorers.push(honour);
    else bucket.topAssisters.push(honour);

    seasons.set(honour.seasonSlug, season);
  }

  const order = (c: CompetitionHonours) =>
    c.competitionCode ? CODE_ORDER[c.competitionCode] : 99;

  return [...seasons.values()]
    .map((season) => ({
      ...season,
      competitions: season.competitions.sort((a, b) => order(a) - order(b)),
    }))
    .sort((a, b) => b.seasonNumber - a.seasonNumber);
}

export type TitleRow = {
  teamSlug: string | null;
  teamLogo: string | null;
  teamName: string;
  byCode: Record<string, number>;
  titles: number;
  runnersUp: number;
};

/**
 * Most titles. Counted by club, not by name, so a renamed club keeps its
 * history — the newest name it appears under is the one shown.
 */
export async function getTitleTable(): Promise<TitleRow[]> {
  "use cache";
  cacheLife("days");
  cacheTag(TAG.honours, TAG.teams);
  const honours = await allHonours();
  const rows = new Map<string, TitleRow>();
  const latestSeason = new Map<string, number>();

  for (const honour of honours) {
    if (honour.kind !== "champion" && honour.kind !== "runner_up") continue;
    const key = honour.teamId ?? honour.subjectName;
    const row =
      rows.get(key) ??
      ({
        teamSlug: honour.teamSlug,
        teamLogo: honour.teamLogo,
        teamName: honour.subjectName,
        byCode: {},
        titles: 0,
        runnersUp: 0,
      } satisfies TitleRow);

    // A renamed club is shown under the name it carried most recently.
    if (honour.seasonNumber >= (latestSeason.get(key) ?? 0)) {
      latestSeason.set(key, honour.seasonNumber);
      row.teamName = honour.subjectName;
      row.teamSlug = honour.teamSlug;
      row.teamLogo = honour.teamLogo;
    }

    if (honour.kind === "champion") {
      row.titles += 1;
      const code = honour.competitionCode ?? "—";
      row.byCode[code] = (row.byCode[code] ?? 0) + 1;
    } else {
      row.runnersUp += 1;
    }

    rows.set(key, row);
  }

  return [...rows.values()].sort(
    (a, b) =>
      b.titles - a.titles ||
      b.runnersUp - a.runnersUp ||
      a.teamName.localeCompare(b.teamName),
  );
}

/** The trophy row on a club page. */
export async function getTeamHonours(teamId: string): Promise<Honour[]> {
  "use cache";
  cacheLife("days");
  cacheTag(TAG.honours);
  const supabase = publicClient();
  const data = must(await supabase
    .from("season_awards")
    .select(SELECT)
    .eq("team_id", teamId));
  return ((data ?? []) as Row[])
    .map(toHonour)
    .sort(
      (a, b) =>
        b.seasonNumber - a.seasonNumber ||
        (a.kind === "champion" ? -1 : 1) - (b.kind === "champion" ? -1 : 1),
    );
}

/** Honours on a player page — Golden Boots and most-assists awards. */
export async function getPlayerHonours(playerId: string): Promise<Honour[]> {
  "use cache";
  cacheLife("days");
  cacheTag(TAG.honours);
  const supabase = publicClient();
  const data = must(await supabase
    .from("season_awards")
    .select(SELECT)
    .eq("player_id", playerId));
  return ((data ?? []) as Row[])
    .map(toHonour)
    .sort((a, b) => b.seasonNumber - a.seasonNumber);
}
