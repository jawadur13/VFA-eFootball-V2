import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { TAG } from "@/server/cache";
import { publicClient } from "@/server/db";
import { must } from "@/server/public/must";

/**
 * Each crest's small copy, by the crest's own URL: `{ logo_url: logo_thumb_url }`.
 *
 * Keyed by URL rather than by club so the badge component can look it up from
 * the `logoUrl` every page already passes it, without every read of a club
 * learning a second column. Tagged `teams`, which a crest change expires.
 */
export async function getCrestThumbs(): Promise<Record<string, string>> {
  "use cache";
  cacheLife("days");
  cacheTag(TAG.teams);
  const rows = must(
    await publicClient()
      .from("teams")
      .select("logo_url, logo_thumb_url")
      .not("logo_url", "is", null)
      .not("logo_thumb_url", "is", null),
  );
  return Object.fromEntries((rows ?? []).map((row) => [row.logo_url as string, row.logo_thumb_url as string]));
}
