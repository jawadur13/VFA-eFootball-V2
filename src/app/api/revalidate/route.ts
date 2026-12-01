import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { isTableName, tagsForTables } from "@/server/cache";

/**
 * Expires the public caches after a write made outside the admin.
 *
 * Admin actions expire what they wrote themselves (`invalidate` → `expire`).
 * A script run against the database by the owner's request — a result, a
 * fixture list, a transfer — does not, so the live site kept serving the old
 * data for up to a day (`cacheLife("days")`). The script now POSTs the tables
 * it wrote here (`scripts/refresh-cache.mjs`), and the same `TAGS_FOR_TABLE`
 * map the admin uses decides which caches go.
 *
 * `{ expire: 0 }`: the next visitor gets fresh data, never the stale page while
 * it refreshes — the same as `updateTag` in an admin action, which a route
 * handler cannot call.
 *
 * Body: `{ "tables": ["matches", "player_match_stats"] }`.
 * Auth: `Authorization: Bearer $REVALIDATE_SECRET`. Without the secret the
 * route answers 503: it is off, not open.
 */
export async function POST(request: Request) {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret) {
    return new Response("Not configured", { status: 503 });
  }

  if (!sameSecret(request.headers.get("authorization"), `Bearer ${secret}`)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "The body must be JSON" }, { status: 400 });
  }

  const tables: unknown = (body as { tables?: unknown } | null)?.tables;
  if (!Array.isArray(tables) || tables.length === 0) {
    return Response.json({ error: "Name the tables that were written" }, { status: 400 });
  }
  const unknown = tables.filter((table) => !isTableName(table));
  if (unknown.length > 0) {
    return Response.json({ error: "Unknown table", unknown }, { status: 400 });
  }

  const tags = tagsForTables(tables.filter(isTableName));
  for (const tag of tags) revalidateTag(tag, { expire: 0 });
  return Response.json({ ok: true, tags });
}

/** A constant-time compare, so the response time says nothing about the secret. */
function sameSecret(given: string | null, expected: string): boolean {
  const a = Buffer.from(given ?? "");
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
