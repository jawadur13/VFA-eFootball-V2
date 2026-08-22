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
    .select("id, name, short_name, slug, logo_url, bio, socials")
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

  // League position, if the club is in a table.
  const { data: standing } = await supabase
    .from("standings")
    .select("rank, played, won, drawn, lost, points, goal_diff, stages(name, competitions(name, slug))")
    .eq("team_id", teamId)
    .order("rank")
    .limit(1)
    .maybeSingle();

  return {
    season,
    standing,
    fixtures: matches.filter((m) => m.status !== "played").slice(0, 5),
    results: matches.filter((m) => m.status === "played").slice(-5).reverse(),
    squadSize: squad.length,
  };
}

export async function getManagerSquad(teamId: string) {
  return sortSquad(await getSquad(teamId));
}
