"use server";

import { revalidatePath } from "next/cache";
import { expire } from "@/server/admin/expire";
import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { guarded, ok, fail, type ActionResult } from "@/server/admin/shared";
import { getCurrentSeason } from "@/server/public/seasons";
import type { Database } from "@/lib/database.types";

type Position = Database["public"]["Enums"]["player_position"];
const POSITIONS: Position[] = ["GK", "DF", "MF", "FW"];

function revalidatePlayers() {
  expire("players", "roster_memberships");
  revalidatePath("/admin/players");
  expire("players", "roster_memberships");
  revalidatePath("/teams");
}

function parseOptionalInt(value: FormDataEntryValue | null): number | null {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isInteger(parsed) ? parsed : null;
}

/**
 * Squad membership is logged as it happens (D43), so an archived season shows
 * who was actually in the squad — including someone who joined in Gameweek 3
 * and left in Gameweek 9.
 */
async function openMembership(
  supabase: Awaited<ReturnType<typeof authedClient>>,
  player: { id: string; name: string; position: Position; jersey_no: number | null },
  teamId: string,
) {
  const season = await getCurrentSeason();
  if (!season) return;

  await supabase.from("roster_memberships").insert({
    season_id: season.id,
    team_id: teamId,
    player_id: player.id,
    name: player.name,
    position: player.position,
    jersey_no: player.jersey_no,
  });
}

async function closeMembership(
  supabase: Awaited<ReturnType<typeof authedClient>>,
  playerId: string,
  teamId: string,
) {
  const season = await getCurrentSeason();
  if (!season) return;

  await supabase
    .from("roster_memberships")
    .update({ left_on: new Date().toISOString().slice(0, 10) })
    .eq("season_id", season.id)
    .eq("team_id", teamId)
    .eq("player_id", playerId)
    .is("left_on", null);
}

export async function createPlayer(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("players.manage");
    const supabase = await authedClient();

    const teamId = String(formData.get("team_id") ?? "");
    const name = String(formData.get("name") ?? "").trim();
    const position = String(formData.get("position") ?? "") as Position;

    if (!teamId) return fail("Choose a club.");
    if (!name) return fail("Player name is required.");
    if (!POSITIONS.includes(position)) return fail("Choose a position.");

    const { data, error } = await supabase
      .from("players")
      .insert({
        team_id: teamId,
        name,
        position,
        jersey_no: parseOptionalInt(formData.get("jersey_no")),
        photo_url: String(formData.get("photo_url") ?? "").trim() || null,
      })
      .select("id, name, position, jersey_no")
      .single();

    if (error) return fail(error.message);

    await openMembership(supabase, data, teamId);
    await writeAudit(actor, {
      action: "player.create",
      entity: "players",
      entityId: data.id,
      after: { name, position, team_id: teamId },
    });
    revalidatePlayers();
    return ok;
  });
}

export async function updatePlayer(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("players.manage");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    const teamId = String(formData.get("team_id") ?? "");
    const name = String(formData.get("name") ?? "").trim();
    const position = String(formData.get("position") ?? "") as Position;

    if (!id) return fail("Missing player id.");
    if (!name) return fail("Player name is required.");
    if (!POSITIONS.includes(position)) return fail("Choose a position.");

    const { data: before } = await supabase
      .from("players")
      .select("team_id, name, position, jersey_no")
      .eq("id", id)
      .maybeSingle();

    const jerseyNo = parseOptionalInt(formData.get("jersey_no"));
    const { error } = await supabase
      .from("players")
      .update({
        team_id: teamId || null,
        name,
        position,
        jersey_no: jerseyNo,
        photo_url: String(formData.get("photo_url") ?? "").trim() || null,
      })
      .eq("id", id);

    if (error) return fail(error.message);

    // A transfer closes the old membership and opens a new one.
    if (before && before.team_id !== (teamId || null)) {
      if (before.team_id) await closeMembership(supabase, id, before.team_id);
      if (teamId) {
        await openMembership(
          supabase,
          { id, name, position, jersey_no: jerseyNo },
          teamId,
        );
      }
    }

    await writeAudit(actor, {
      action: "player.update",
      entity: "players",
      entityId: id,
      before,
      after: { name, position, team_id: teamId || null },
    });
    revalidatePlayers();
    return ok;
  });
}

/**
 * Take a player out of a squad without touching their record (D34).
 *
 * This is the season-start action: it leaves every goal and assist they ever
 * scored intact, which a delete would not — `player_match_stats` refuses to
 * cascade for exactly that reason.
 */
/**
 * Release a player from their club.
 *
 * They become a **free agent** — still in the league's pool, still findable,
 * still holding every goal they ever scored. They are not retired: VFA
 * re-drafts every squad each season, so "not at a club right now" is the
 * normal state of most of the pool for part of the year, and marking it
 * `retired` used to hide them from the only screen that could put them back.
 * That is how one footballer became two rows with half a career each.
 */
export async function removePlayerFromSquad(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("players.manage");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    if (!id) return fail("Missing player id.");

    const { data: before } = await supabase
      .from("players")
      .select("team_id, name")
      .eq("id", id)
      .maybeSingle();

    const { error } = await supabase
      .from("players")
      .update({ team_id: null })
      .eq("id", id);
    if (error) return fail(error.message);

    if (before?.team_id) await closeMembership(supabase, id, before.team_id);

    await writeAudit(actor, {
      action: "player.release",
      entity: "players",
      entityId: id,
      before,
    });
    revalidatePlayers();
    return ok;
  });
}

/**
 * Retire a player, or bring them back.
 *
 * Deliberate and rare: a card nobody will use again. Releasing is what happens
 * at the end of a season; this is what happens when someone should not appear
 * in the draft at all. Reversible, which is the point — the old code had no
 * way back at all.
 */
export async function setPlayerStatus(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("players.manage");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    if (!id) return fail("Missing player id.");

    const retire = String(formData.get("status") ?? "") === "retired";

    const { data: before } = await supabase
      .from("players")
      .select("name, status, team_id")
      .eq("id", id)
      .maybeSingle();
    if (!before) return fail("Player not found.");

    const { error } = await supabase
      .from("players")
      .update({
        status: retire ? "retired" : "active",
        // Retiring also ends any current club: they are out of the league.
        ...(retire ? { team_id: null } : {}),
      })
      .eq("id", id);
    if (error) return fail(error.message);

    if (retire && before.team_id) await closeMembership(supabase, id, before.team_id);

    await writeAudit(actor, {
      action: retire ? "player.retire" : "player.reinstate",
      entity: "players",
      entityId: id,
      before: { status: before.status },
      after: { status: retire ? "retired" : "active" },
    });
    revalidatePlayers();
    return ok;
  });
}

/** Empty a whole squad in one click — the normal start-of-season action. */
export async function clearRoster(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("players.manage");
    const supabase = await authedClient();

    const teamId = String(formData.get("team_id") ?? "");
    if (!teamId) return fail("Missing club id.");

    const { data: players } = await supabase
      .from("players")
      .select("id")
      .eq("team_id", teamId);

    // Free agents, not retirees — see `removePlayerFromSquad`.
    const { error } = await supabase
      .from("players")
      .update({ team_id: null })
      .eq("team_id", teamId);
    if (error) return fail(error.message);

    const season = await getCurrentSeason();
    if (season) {
      await supabase
        .from("roster_memberships")
        .update({ left_on: new Date().toISOString().slice(0, 10) })
        .eq("season_id", season.id)
        .eq("team_id", teamId)
        .is("left_on", null);
    }

    await writeAudit(actor, {
      action: "team.roster.clear",
      entity: "teams",
      entityId: teamId,
      after: { released: players?.length ?? 0 },
    });
    revalidatePlayers();
    return ok;
  });
}

/**
 * Release every squad in the league — the start of a season.
 *
 * VFA re-drafts from nothing each year, so this is one action rather than four
 * hundred: every player becomes a free agent, every membership closes, and not
 * one record is lost. What made this dangerous before was that releasing also
 * retired, which hid the entire pool from the only screen that could put it
 * back together again.
 */
export async function releaseAllSquads(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("players.manage");
    const supabase = await authedClient();

    // Typing the word is the confirmation: this touches every club at once.
    if (
      String(formData.get("confirm") ?? "")
        .trim()
        .toUpperCase() !== "RELEASE"
    ) {
      return fail("Type RELEASE to confirm.");
    }

    const { count: released } = await supabase
      .from("players")
      .select("id", { count: "exact", head: true })
      .not("team_id", "is", null);

    const { error } = await supabase
      .from("players")
      .update({ team_id: null })
      .not("team_id", "is", null);
    if (error) return fail(error.message);

    const season = await getCurrentSeason();
    if (season) {
      await supabase
        .from("roster_memberships")
        .update({ left_on: new Date().toISOString().slice(0, 10) })
        .eq("season_id", season.id)
        .is("left_on", null);
    }

    await writeAudit(actor, {
      action: "squads.release_all",
      entity: "seasons",
      entityId: season?.id ?? null,
      after: { released: released ?? 0 },
    });

    revalidatePlayers();
    return ok;
  });
}

/**
 * Real deletion, offered only for a player with no recorded statistics — the
 * typo case. The database refuses anything else (ON DELETE RESTRICT).
 */
export async function deletePlayer(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("players.manage");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    if (!id) return fail("Missing player id.");

    const { count } = await supabase
      .from("player_match_stats")
      .select("id", { count: "exact", head: true })
      .eq("player_id", id);

    if ((count ?? 0) > 0) {
      return fail(
        "This player has recorded goals or assists, so deleting them would erase " +
          "part of a season's history. Remove them from the squad instead.",
      );
    }

    const { error } = await supabase.from("players").delete().eq("id", id);
    if (error) return fail(error.message);

    await writeAudit(actor, { action: "player.delete", entity: "players", entityId: id });
    revalidatePlayers();
    return ok;
  });
}
