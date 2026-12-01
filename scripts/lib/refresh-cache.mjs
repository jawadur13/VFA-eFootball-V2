/**
 * Expire the live site's caches after a script writes to the database.
 *
 * Admin actions expire what they write; a script does not, and the public
 * pages kept the old data for up to a day. This POSTs the tables the script
 * wrote to `/api/revalidate` (src/app/api/revalidate/route.ts), which expires
 * the same caches an admin save would.
 *
 * Needs REVALIDATE_URL and REVALIDATE_SECRET in the environment (.env.local,
 * loaded by the caller). The secret is sent, never printed.
 *
 * @param {string[]} tables table names from TAGS_FOR_TABLE, e.g. ["matches", "player_match_stats"]
 * @returns {Promise<string[]>} the cache tags the site expired
 */
export async function refreshCache(tables) {
  const url = process.env.REVALIDATE_URL;
  const secret = process.env.REVALIDATE_SECRET;
  if (!url || !secret) throw new Error("Set REVALIDATE_URL and REVALIDATE_SECRET in .env.local");

  const res = await fetch(url, {
    method: "POST",
    headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
    body: JSON.stringify({ tables }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = [body.error, body.unknown?.join(", ")].filter(Boolean).join(": ");
    throw new Error(`Cache refresh failed: HTTP ${res.status}${detail ? ` (${detail})` : ""}`);
  }
  return body.tags;
}
