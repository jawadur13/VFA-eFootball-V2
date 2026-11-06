"use server";

import { revalidatePath } from "next/cache";
import { expire } from "@/server/admin/expire";
import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { guarded, ok, fail, type ActionResult } from "@/server/admin/shared";
import { transferPlayer } from "@/server/admin/transfer";
import { applySquadEdit, readSquadEdit } from "@/server/admin/squad-edit";
import type { Database } from "@/lib/database.types";

type Position = Database["public"]["Enums"]["player_position"];
const POSITIONS: Position[] = ["GK", "DF", "MF", "FW"];

/**
 * Building a squad, one player at a time.
 *
 * Every one of these writes exactly what the old player form wrote — the
 * club on the player, and a `roster_memberships` row opened or closed — so
 * nothing about how history is kept changes here. Only the number of
 * keystrokes does.
 *
 * A move goes through `transferPlayer`, one database call.
 */

function revalidateSquad(teamId: string) {
  expire("players", "roster_memberships");
  revalidatePath(`/admin/teams/${teamId}/squad`);
  expire("players", "roster_memberships");
  revalidatePath("/admin/players");
  expire("players", "roster_memberships");
  revalidatePath("/teams");
}

/** Put a player who already exists into this squad. */
export async function addToSquad(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("players.manage");
    const supabase = await authedClient();

    const teamId = String(formData.get("team_id") ?? "");
    const playerId = String(formData.get("player_id") ?? "");
    if (!teamId || !playerId) return fail("Missing club or player.");

    const { data: player } = await supabase
      .from("players")
      .select("id, name, position, jersey_no, team_id, status")
      .eq("id", playerId)
      .maybeSingle();
    if (!player) return fail("Player not found.");

    if (player.team_id === teamId) return ok;
    if (player.status === "retired") {
      return fail(`${player.name} is retired. Reinstate them first.`);
    }

    const problem = await transferPlayer(supabase, playerId, teamId);
    if (problem) return fail(problem);

    await writeAudit(actor, {
      action: "squad.add",
      entity: "teams",
      entityId: teamId,
      before: { team_id: player.team_id },
      after: { player_id: playerId, name: player.name },
    });

    revalidateSquad(teamId);
    return ok;
  });
}

/** Create somebody the pool has never seen, and sign them at once. */
export async function createIntoSquad(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("players.manage");
    const supabase = await authedClient();

    const teamId = String(formData.get("team_id") ?? "");
    const name = String(formData.get("name") ?? "").trim();
    const position = String(formData.get("position") ?? "") as Position;
    const disambiguator = String(formData.get("disambiguator") ?? "").trim();

    if (!teamId) return fail("Missing club.");
    if (!name) return fail("A name is required.");
    if (!POSITIONS.includes(position)) return fail("Choose a position.");

    const { data: created, error } = await supabase
      .from("players")
      .insert({
        team_id: teamId,
        name,
        position,
        disambiguator: disambiguator || null,
      })
      .select("id")
      .maybeSingle();

    /*
      23505 is the unique key on the normalised name. It means somebody already
      exists whom the screen should have offered — so the message names them
      rather than reporting a constraint.
    */
    if (error) {
      if (error.code === "23505") {
        const { data: existing } = await supabase
          .from("players")
          .select("name, teams(name)")
          .ilike("name", name)
          .maybeSingle();
        return fail(
          existing
            ? `${existing.name} already exists${existing.teams?.name ? ` at ${existing.teams.name}` : " as a free agent"}. Search for them instead, or give this one a note to tell them apart.`
            : "A player with that name already exists.",
        );
      }
      return fail(error.message);
    }

    if (created) {
      // Already at the club, so this only opens the spell.
      const problem = await transferPlayer(supabase, created.id, teamId);
      if (problem) return fail(`${name} was created, but their squad history was not: ${problem}`);
    }

    await writeAudit(actor, {
      action: "squad.create",
      entity: "teams",
      entityId: teamId,
      after: { name, position },
    });

    revalidateSquad(teamId);
    return ok;
  });
}

/** Take a player out of this squad. They stay in the pool. */
export async function removeFromSquad(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("players.manage");
    const supabase = await authedClient();

    const teamId = String(formData.get("team_id") ?? "");
    const playerId = String(formData.get("player_id") ?? "");
    if (!teamId || !playerId) return fail("Missing club or player.");

    const problem = await transferPlayer(supabase, playerId, null);
    if (problem) return fail(problem);

    await writeAudit(actor, {
      action: "squad.remove",
      entity: "teams",
      entityId: teamId,
      before: { player_id: playerId },
    });

    revalidateSquad(teamId);
    return ok;
  });
}

/** Shirt number and position, edited in place from the squad list. */
export async function updateSquadPlayer(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("players.manage");
    const supabase = await authedClient();

    const teamId = String(formData.get("team_id") ?? "");
    const playerId = String(formData.get("player_id") ?? "");
    const position = String(formData.get("position") ?? "") as Position;

    if (!playerId) return fail("Missing player.");
    if (!teamId) return fail("Missing club.");
    if (!POSITIONS.includes(position)) return fail("Choose a position.");

    const edit = readSquadEdit(formData);
    if ("error" in edit) return fail(edit.error);

    const { error: positionError } = await supabase
      .from("players")
      .update({ position })
      .eq("id", playerId);
    if (positionError) return fail(positionError.message);

    const problem = await applySquadEdit(supabase, teamId, playerId, edit);
    if (problem) return fail(problem);

    await writeAudit(actor, {
      action: "squad.update",
      entity: "players",
      entityId: playerId,
      after: { position, jersey_no: edit.jerseyNo, captain_rank: edit.captainRank },
    });

    revalidateSquad(teamId);
    return ok;
  });
}
