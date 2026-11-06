"use server";

import { revalidatePath } from "next/cache";
import { expire } from "@/server/admin/expire";
import { requireManager } from "@/server/auth";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { guarded, ok, fail, type ActionResult } from "@/server/admin/shared";
import { SOCIAL_KEYS } from "@/lib/socials";
import { BIO_MAX } from "@/lib/limits";
import { isOwnStorageUrl } from "@/lib/storage-url";

const BAD_BIO = `Keep it to ${BIO_MAX} characters or fewer.`;
const BAD_IMAGE = "Use the upload button to set the image.";

/** Every platform on the form, as it was filled in. Blanks are not stored. */
function readSocials(formData: FormData): Record<string, string> | null {
  const socials: Record<string, string> = {};
  for (const key of SOCIAL_KEYS) {
    const value = String(formData.get(key) ?? "")
      .trim()
      .slice(0, 200);
    if (value) socials[key] = value;
  }
  return Object.keys(socials).length > 0 ? socials : null;
}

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
    const actor = await requireManager();
    const supabase = await authedClient();

    const teamId = String(formData.get("team_id") ?? "");
    if (!teamId) return fail("You do not have a club assigned yet.");

    const bio = String(formData.get("bio") ?? "").trim();
    const logoUrl = String(formData.get("logo_url") ?? "").trim();
    if (bio.length > BIO_MAX) return fail(BAD_BIO);
    if (logoUrl && !isOwnStorageUrl(logoUrl, process.env.NEXT_PUBLIC_SUPABASE_URL))
      return fail(BAD_IMAGE);

    const { error } = await supabase
      .from("teams")
      .update({
        bio: bio || null,
        logo_url: logoUrl || null,
        socials: readSocials(formData),
      })
      .eq("id", teamId);

    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "team.branding.update",
      entity: "teams",
      entityId: teamId,
      after: { bio: bio || null, logo_url: logoUrl || null },
    });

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
    if (bio.length > BIO_MAX) return fail(BAD_BIO);
    if (photoUrl && !isOwnStorageUrl(photoUrl, process.env.NEXT_PUBLIC_SUPABASE_URL))
      return fail(BAD_IMAGE);

    const { data, error } = await supabase
      .from("managers")
      .update({
        nickname: nickname || null,
        bio: bio || null,
        photo_url: photoUrl || null,
        socials: readSocials(formData),
      })
      .eq("profile_id", actor.id)
      .select("id")
      .maybeSingle();

    if (error) return fail(error.message);
    if (!data) return fail("You do not have a manager profile yet.");

    await writeAudit(actor, {
      action: "manager.profile.update",
      entity: "managers",
      entityId: data.id,
      after: { nickname: nickname || null, bio: bio || null, photo_url: photoUrl || null },
    });

    expire("managers");
    revalidatePath("/dashboard/profile");
    expire("managers");
    revalidatePath(`/managers/${data.id}`);
    expire("managers", "teams");
    revalidatePath("/teams");
    return ok;
  });
}
