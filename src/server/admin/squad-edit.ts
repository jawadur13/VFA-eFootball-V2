import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { dbMessage } from "@/server/admin/shared";
import { isCaptainRank, parseJersey } from "@/lib/squad-warnings";

/**
 * The two things about a player that both an admin and that club's own manager
 * may change: the shirt number and the armband.
 *
 * Shared rather than written twice, because the rules are not obvious and two
 * copies would drift. The database enforces them independently — a unique
 * index on (team, captain_rank) and a column guard on everything else — so
 * this is the convenience, not the boundary.
 */

type Client = SupabaseClient<Database>;

export type SquadEdit = {
  jerseyNo: number | null;
  captainRank: number | null;
};

/** Read both fields off a form, or say what is wrong with them. */
export function readSquadEdit(formData: FormData): SquadEdit | { error: string } {
  const jersey = parseJersey(String(formData.get("jersey_no") ?? ""));
  if ("error" in jersey) return jersey;

  const raw = String(formData.get("captain_rank") ?? "").trim();
  // The Select uses a sentinel because an empty string is not a valid value.
  const rank = !raw || raw === "none" ? null : Number(raw);
  if (rank !== null && !isCaptainRank(rank)) return { error: "Not a captaincy." };

  return { jerseyNo: jersey.value, captainRank: rank };
}

/**
 * Apply an edit, taking the armband off whoever was wearing it.
 *
 * One captain per club is a unique index, so naming a second one would fail
 * with a constraint error and a message nobody could act on. Handing it over
 * is what the person meant, and it is what happens on a real team sheet.
 *
 * Not a transaction: PostgREST has no way to ask for one, so for a moment the
 * club has no captain rather than two. That is the safe order — the other way
 * round is the one that hits the index.
 */
export async function applySquadEdit(
  supabase: Client,
  teamId: string,
  playerId: string,
  edit: SquadEdit,
): Promise<string | null> {
  if (edit.captainRank !== null) {
    const { error } = await supabase
      .from("players")
      .update({ captain_rank: null })
      .eq("team_id", teamId)
      .eq("captain_rank", edit.captainRank)
      .neq("id", playerId);
    if (error) return dbMessage(error);
  }

  const { error } = await supabase
    .from("players")
    .update({ jersey_no: edit.jerseyNo, captain_rank: edit.captainRank })
    .eq("id", playerId);

  return error ? dbMessage(error) : null;
}
