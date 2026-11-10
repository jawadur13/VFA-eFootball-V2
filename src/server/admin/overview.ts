import "server-only";

import { authedClient } from "@/server/db";
import { onlyGames } from "@/server/public/only-games";
import { loadDraft, loadPublished } from "@/server/admin/rulebook";
import { countUnpublishedChanges } from "@/lib/rulebook";
import { findLevelClusters } from "@/server/admin/tie-breaks";
import type { Actor } from "@/server/auth";
import { can } from "@/server/auth";
import { gameweekText } from "@/lib/gameweek-text";

/**
 * What the admin overview needs to say "here is what wants doing".
 *
 * The old page counted clubs, players and managers — true, but nothing an
 * admin acts on. These are the open loops: results not entered, ties nobody
 * has decided, rulebook edits nobody has published.
 *
 * Every item is gated by the capability that would let the admin act on it, so
 * the dashboard never points at a door they cannot open.
 */

export type OverviewItem = {
  label: string;
  count: number;
  href: string;
  /** True when the count being non-zero is something to deal with. */
  needsAttention: boolean;
  hint: string;
};

export type Overview = {
  seasonName: string | null;
  gameweekLabel: string | null;
  items: OverviewItem[];
  recent: { action: string; actor: string; at: string }[];
};

export async function buildOverview(actor: Actor): Promise<Overview> {
  const supabase = await authedClient();

  const { data: season } = await supabase
    .from("seasons")
    .select("id, name")
    .eq("status", "active")
    .maybeSingle();

  if (!season) {
    return { seasonName: null, gameweekLabel: null, items: [], recent: [] };
  }

  const { data: gameweek } = await supabase
    .from("gameweeks")
    .select("id, number, name")
    .eq("season_id", season.id)
    .eq("is_current", true)
    .maybeSingle();

  const { data: competitions } = await supabase
    .from("competitions")
    .select("id")
    .eq("season_id", season.id);
  const competitionIds = (competitions ?? []).map((c) => c.id);
  const scoped =
    competitionIds.length > 0 ? competitionIds : ["00000000-0000-0000-0000-000000000000"];

  const items: OverviewItem[] = [];

  // Unplayed matches in the Gameweek everyone is currently working through.
  if (gameweek && can(actor, "results.enter")) {
    // Games, not ties: a two-legged tie has no result of its own to enter.
    const { count } = await onlyGames(
      supabase
        .from("matches")
        .select("id", { count: "exact", head: true })
        .eq("gameweek_id", gameweek.id),
    ).in("status", ["scheduled", "live"]);
    items.push({
      label: "Results to enter",
      count: count ?? 0,
      href: "/admin/matches?status=scheduled",
      needsAttention: (count ?? 0) > 0,
      hint: "in the current Gameweek",
    });
  }

  // Fixtures nobody has put in a Gameweek — invisible to the public until they are.
  if (can(actor, "gameweeks.manage")) {
    // Games, not ties: a tie takes the Gameweek of its second leg.
    const { count } = await onlyGames(
      supabase
        .from("matches")
        .select("id", { count: "exact", head: true })
        .in("competition_id", scoped)
        .is("gameweek_id", null),
    ).eq("status", "scheduled");
    items.push({
      label: "Fixtures without a Gameweek",
      count: count ?? 0,
      href: "/admin/matches",
      needsAttention: (count ?? 0) > 0,
      hint: "hidden from the public fixtures page",
    });
  }

  // Clubs the database cannot separate.
  if (can(actor, "standings.resolve")) {
    const clusters = await findLevelClusters(season.id);
    const undecided = clusters.filter((cluster) => !cluster.resolved).length;
    items.push({
      label: "Ties to decide",
      count: undecided,
      href: "/admin/standings",
      needsAttention: undecided > 0,
      hint: "clubs still exactly level",
    });
  }

  // Rulebook edits nobody has published.
  if (can(actor, "rules.manage")) {
    const [draft, published] = await Promise.all([loadDraft(), loadPublished()]);
    const changes = countUnpublishedChanges(draft, published.nodes);
    items.push({
      label: "Unpublished rule changes",
      count: changes,
      href: "/admin/rules",
      needsAttention: changes > 0,
      hint: "not visible on /rules yet",
    });
  }

  // News sitting in draft.
  if (can(actor, "news.manage")) {
    const { count } = await supabase
      .from("news")
      .select("id", { count: "exact", head: true })
      .eq("status", "draft");
    items.push({
      label: "News drafts",
      count: count ?? 0,
      href: "/admin/news",
      needsAttention: false,
      hint: "written but not published",
    });
  }

  // Who changed what, most recently.
  const { data: audit } = await supabase
    .from("audit_log")
    .select("action, actor_name, created_at")
    .order("created_at", { ascending: false })
    .limit(6);

  return {
    seasonName: season.name,
    gameweekLabel: gameweek ? gameweekText(gameweek.number, gameweek.name) : null,
    items,
    recent: (audit ?? []).map((row) => ({
      action: row.action,
      actor: row.actor_name,
      at: row.created_at,
    })),
  };
}
