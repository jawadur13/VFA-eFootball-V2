import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { dbMessage } from "@/server/admin/shared";

type Client = SupabaseClient<Database>;

/**
 * Move a player to a club, or release them with a null club.
 *
 * One database call, `transfer_player` (migration 0038): it closes the open
 * spell and opens the new one with today's date in Dhaka and the current
 * Gameweek — a transfer mid-season has to be readable on a site whose only
 * unit of time is the Gameweek (D1) — and clears the armband, all or nothing.
 * Before a season starts there is no current Gameweek, and null is the right
 * answer: the squad was built before any of it.
 *
 * For a player who is already at the club it only opens the spell, which is
 * how a newly created player gets theirs.
 *
 * Returns a plain sentence on failure (`dbMessage`), null on success.
 */
export async function transferPlayer(
  supabase: Client,
  playerId: string,
  teamId: string | null,
): Promise<string | null> {
  const { error } = await supabase.rpc("transfer_player", {
    p_player: playerId,
    p_to_team: teamId,
  });
  return error ? dbMessage(error) : null;
}
