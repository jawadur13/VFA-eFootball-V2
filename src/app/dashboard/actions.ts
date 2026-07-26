"use server";

import { revalidatePath } from "next/cache";
import { requireManager } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";

export type ActionResult = { error: string | null };

const ok: ActionResult = { error: null };
function fail(message: string): ActionResult {
  return { error: message };
}

/**
 * Update the branding of the signed-in manager's own team.
 *
 * Uses the RLS-scoped server client (NOT the admin client), so Postgres
 * enforces both row ownership (teams_update_own) and the column guard that
 * limits managers to bio / socials / logo_url.
 */
export async function updateTeamBranding(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireManager();
  const supabase = await createClient();

  const teamId = String(formData.get("team_id") ?? "");
  if (!teamId) return fail("You don't have a team assigned yet.");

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

  revalidatePath("/dashboard");
  return ok;
}
