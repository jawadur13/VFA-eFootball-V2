import "server-only";

import { updateTag } from "next/cache";
import { TAGS_FOR_TABLE, type CacheTag, type TableName } from "@/server/cache";

/**
 * Expire the caches a write just invalidated.
 *
 * Actions name the **tables** they wrote, not the pages that happen to show
 * them — a page list goes stale the moment someone adds a route, whereas the
 * table a query reads is a fact about the query. `TAGS_FOR_TABLE` turns one
 * into the other, so entering a result expires matches, standings and the
 * leaderboards without the action having to know that.
 *
 * `updateTag` rather than `revalidateTag`: the admin who just saved must see
 * their own change on the next request, not stale content while it refreshes.
 * Must be called from inside a Server Action.
 */
export function expire(...tables: TableName[]): void {
  const tags = new Set<CacheTag>();
  for (const table of tables) {
    for (const tag of TAGS_FOR_TABLE[table]) tags.add(tag);
  }
  for (const tag of tags) updateTag(tag);
}
