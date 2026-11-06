import "server-only";

import { revalidatePath } from "next/cache";
import { expire } from "@/server/admin/expire";
import type { TableName } from "@/server/cache";

/** A path to revalidate, or a path with the segment type when it is a layout. */
export type InvalidatePath = string | readonly [path: string, type: "layout" | "page"];

/**
 * What every write ends with: expire the caches the tables feed, then
 * revalidate the pages that render them.
 *
 * Name the **tables** written (`TAGS_FOR_TABLE` turns them into tags) and the
 * paths that show them. The tables are typed, so a misspelt one fails
 * typecheck instead of quietly expiring nothing — the failure mode the
 * hand-written pairs of `expire(...)` and `revalidatePath(...)` had.
 *
 * Tags are expired once however many paths there are. Must be called from
 * inside a Server Action, like `expire`.
 */
export function invalidate(tables: TableName[], paths: InvalidatePath[] = []): void {
  expire(...tables);
  for (const path of paths) {
    if (typeof path === "string") revalidatePath(path);
    else revalidatePath(path[0], path[1]);
  }
}
