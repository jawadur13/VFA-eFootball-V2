"use server";

import { requireCapability } from "@/server/auth";
import { findPlayers, describePlayer, type PlayerMatch } from "@/server/admin/players";

export type SearchResult = PlayerMatch & { description: string };

/**
 * Who already exists with a name like this.
 *
 * Called as you type, from every screen that could otherwise create a
 * duplicate. It is deliberately the *only* way those screens reach a player:
 * search first, create second.
 */
export async function searchPlayers(term: string): Promise<SearchResult[]> {
  await requireCapability("players.manage");
  const found = await findPlayers(term);
  return found.map((player) => ({ ...player, description: describePlayer(player) }));
}
