import "server-only";

import { authedClient } from "@/server/db";
import { requireManager, type Actor } from "@/server/auth";
import { getCurrentSeason } from "@/server/public/seasons";
import { getTeamMatches } from "@/server/public/matches";
import { getSquad, sortSquad } from "@/server/public/teams";

/**
 * Everything the manager dashboard reads.
 *
 * A manager sees exactly one club — their own — and RLS enforces that
 * independently, so these queries are convenience rather than the boundary.
 */
export type ManagerContext = {
  actor: Actor;
  managerName: string;
  team: {
    id: string;
    name: string;
    shortName: string;
    slug: string;
    logoUrl: string | null;
    /** `retired` is what the database calls a club that no longer competes. */
    status: string;
    bio: string | null;
    socials: { twitter?: string; youtube?: string; discord?: string } | null;
  } | null;
};

export async function getManagerContext(): Promise<ManagerContext> {
  const actor = await requireManager();
  const supabase = await authedClient();

  const { data: manager } = await supabase
    .from("managers")
    .select("id, name")
    .eq("profile_id", actor.id)
    .maybeSingle();

  if (!manager) {
    return { actor, managerName: actor.displayName, team: null };
  }

  const { data: team } = await supabase
    .from("teams")
    .select("id, name, short_name, slug, logo_url, status, bio, socials")
    .eq("manager_id", manager.id)
    .maybeSingle();

  return {
    actor,
    managerName: manager.name,
    team: team
      ? {
          id: team.id,
          name: team.name,
          shortName: team.short_name,
          slug: team.slug,
          logoUrl: team.logo_url,
          status: team.status,
          bio: team.bio,
          socials: (team.socials ?? null) as {
            twitter?: string;
            youtube?: string;
            discord?: string;
          } | null,
        }
      : null,
  };
}

/** The dashboard overview: standing, current Gameweek fixtures, recent results. */
export async function getManagerOverview(teamId: string) {
  const supabase = await authedClient();
  const season = await getCurrentSeason();
  if (!season) {
    return { season: null, standing: null, fixtures: [], results: [], squadSize: 0 };
  }

  const matches = await getTeamMatches(teamId, season.id);
  const squad = await getSquad(teamId);

  /*
    League position **in this season**, if the club is in a table.

    The season filter is the whole of it. Without it this took every standings
    row the club had ever had, ordered by rank and took the first — so it
    showed their best finish in any season, under this season's name. Blaze
    Dominion's dashboard read "League position 1 · 65 pts from 24 played" while
    saying "Season 09" beside it and "no fixtures" below: that was Season 06,
    which they won. Every manager whose club is not in the current season saw
    a placing that belonged to a different year.

    Still ordered by rank, because a club can be in four competitions at once
    and the best of them is the one worth a tile — which is why the hint names
    the competition rather than leaving you to guess.
  */
  const { data: standing } = await supabase
    .from("standings")
    .select(
      "rank, played, won, drawn, lost, points, goal_diff, stages!inner(name, competitions!inner(name, slug, season_id))",
    )
    .eq("team_id", teamId)
    .eq("stages.competitions.season_id", season.id)
    .order("rank")
    .limit(1)
    .maybeSingle();

  return {
    season,
    standing,
    fixtures: matches.filter((m) => m.status !== "played").slice(0, 5),
    results: matches
      .filter((m) => m.status === "played")
      .slice(-5)
      .reverse(),
    squadSize: squad.length,
  };
}

export async function getManagerSquad(teamId: string) {
  return sortSquad(await getSquad(teamId));
}
