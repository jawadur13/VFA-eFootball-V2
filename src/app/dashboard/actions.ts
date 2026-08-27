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

/**
 * A manager's own profile: photograph, nickname, bio, socials.
 *
 * **Not their name**, which is how the league refers to them and stays with an
 * admin — the same line the club draws, where a manager sets the crest and the
 * bio but not what the club is called.
 *
 * **Not their password either**, by instruction: recovery stays with an admin,
 * which is the only way it can work while the addresses are placeholders.
 *
 * The RLS-scoped client again. `managers_update_own` matches on
 * `profile_id = auth.uid()`, so the row is chosen by the session rather than
 * by anything in the form.
 */
export async function updateOwnProfile(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireManager();
    const supabase = await authedClient();

    const nickname = String(formData.get("nickname") ?? "").trim();
    const bio = String(formData.get("bio") ?? "").trim();
    const photoUrl = String(formData.get("photo_url") ?? "").trim();

    const socials: Record<string, string> = {};
    for (const key of ["twitter", "youtube", "discord"]) {
      const value = String(formData.get(key) ?? "").trim();
      if (value) socials[key] = value;
    }

    const { data, error } = await supabase
      .from("managers")
      .update({
        nickname: nickname || null,
        bio: bio || null,
        photo_url: photoUrl || null,
        socials: Object.keys(socials).length > 0 ? socials : null,
      })
      .eq("profile_id", actor.id)
      .select("id")
      .maybeSingle();

    if (error) return fail(error.message);
    if (!data) return fail("You do not have a manager profile yet.");

    expire("managers");
    revalidatePath("/dashboard/profile");
    expire("managers");
    revalidatePath(`/managers/${data.id}`);
    expire("managers", "teams");
    revalidatePath("/teams");
    return ok;
  });
}
