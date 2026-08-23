"use server";

import { revalidatePath } from "next/cache";
import { expire } from "@/server/admin/expire";
import { requireManager } from "@/server/auth";
import { authedClient } from "@/server/db";
import { guarded, ok, fail, type ActionResult } from "@/server/admin/shared";

/**
 * A manager may change their club's bio, socials and logo — nothing else.
 *
 * Goes through the RLS-scoped client on purpose: Postgres checks both the row
 * (this manager owns this club) and the columns (a trigger rejects any attempt
 * to touch name, slug, manager or status).
 */
export async function updateTeamBranding(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireManager();
    const supabase = await authedClient();

    const teamId = String(formData.get("team_id") ?? "");
    if (!teamId) return fail("You do not have a club assigned yet.");

    const bio = String(formData.get("bio") ?? "").trim();
    const logoUrl = String(formData.get("logo_url") ?? "").trim();
    const twitter = String(formData.get("twitter") ?? "").trim();
    const youtube = String(formData.get("youtube") ?? "").trim();
    const discord = String(formData.get("discord") ?? "").trim();

    const socials: Record<string, string> = {};
    if (twitter) socials.twitter = twitter;
    if (youtube) socials.youtube = youtube;
    if (discord) socials.discord = discord;

    const { error } = await supabase
      .from("teams")
      .update({
        bio: bio || null,
        logo_url: logoUrl || null,
        socials: Object.keys(socials).length > 0 ? socials : null,
      })
      .eq("id", teamId);

    if (error) return fail(error.message);

    expire("teams");
    revalidatePath("/dashboard");
    expire("teams");
    revalidatePath("/dashboard/team");
    expire("teams");
    revalidatePath("/teams");
    return ok;
  });
}
