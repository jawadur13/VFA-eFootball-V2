"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";

export type ActionResult = { error: string | null };

const ok: ActionResult = { error: null };
function fail(message: string): ActionResult {
  return { error: message };
}

/** The manager dialog's team Select uses this sentinel for "No team". */
const NO_TEAM = "__none__";

function parseTeamId(formData: FormData): string | null {
  const raw = String(formData.get("team_id") ?? "").trim();
  return !raw || raw === NO_TEAM ? null : raw;
}

/**
 * Re-point a team's manager_id.
 *
 * `teams.manager_id` is UNIQUE, so a manager can hold at most one team and a
 * team at most one manager. Before assigning, we clear any team that currently
 * points at this manager, and (implicitly) the target team's previous manager
 * link is overwritten. Uses the admin client to bypass RLS.
 */
async function linkTeam(
  admin: ReturnType<typeof createAdminClient>,
  managerId: string,
  teamId: string | null,
): Promise<string | null> {
  // Detach this manager from any team it currently holds.
  const { error: detachError } = await admin
    .from("teams")
    .update({ manager_id: null })
    .eq("manager_id", managerId);
  if (detachError) return detachError.message;

  if (!teamId) return null;

  const { error: attachError } = await admin
    .from("teams")
    .update({ manager_id: managerId })
    .eq("id", teamId);
  if (attachError) return attachError.message;

  return null;
}

export async function createManager(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();

  const name = String(formData.get("name") ?? "").trim();
  const nickname = String(formData.get("nickname") ?? "").trim();
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");
  const teamId = parseTeamId(formData);

  if (!name) return fail("Manager name is required.");
  if (!email) return fail("Login email is required.");
  if (password.length < 8)
    return fail("Password must be at least 8 characters.");

  const admin = createAdminClient();

  // 1. Create the auth user (login account). email_confirm skips verification.
  const { data: created, error: authError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (authError || !created.user) {
    return fail(authError?.message ?? "Could not create the login account.");
  }
  const userId = created.user.id;

  // 2. Profile row (role=manager). Upsert in case a trigger pre-created it.
  const { error: profileError } = await admin.from("profiles").upsert({
    id: userId,
    role: "manager",
    display_name: nickname || name,
  });
  if (profileError) {
    await admin.auth.admin.deleteUser(userId);
    return fail(profileError.message);
  }

  // 3. Manager row.
  const { data: manager, error: managerError } = await admin
    .from("managers")
    .insert({
      profile_id: userId,
      name,
      nickname: nickname || null,
    })
    .select("id")
    .single();
  if (managerError || !manager) {
    await admin.auth.admin.deleteUser(userId); // cascades to profile
    return fail(managerError?.message ?? "Could not create the manager.");
  }

  // 4. Optionally link to a team.
  if (teamId) {
    const linkError = await linkTeam(admin, manager.id, teamId);
    if (linkError) return fail(linkError);
  }

  revalidatePath("/admin/managers");
  revalidatePath("/admin/teams");
  return ok;
}

export async function updateManager(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();

  const id = String(formData.get("id") ?? "");
  const profileId = String(formData.get("profile_id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const nickname = String(formData.get("nickname") ?? "").trim();
  const bio = String(formData.get("bio") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const teamId = parseTeamId(formData);

  if (!id) return fail("Missing manager id.");
  if (!profileId) return fail("Missing profile id.");
  if (!name) return fail("Manager name is required.");
  if (password && password.length < 8)
    return fail("Password must be at least 8 characters.");

  const admin = createAdminClient();

  const { error: managerError } = await admin
    .from("managers")
    .update({
      name,
      nickname: nickname || null,
      bio: bio || null,
    })
    .eq("id", id);
  if (managerError) return fail(managerError.message);

  // Keep the profile display name in sync.
  const { error: profileError } = await admin
    .from("profiles")
    .update({ display_name: nickname || name })
    .eq("id", profileId);
  if (profileError) return fail(profileError.message);

  // Optional password reset.
  if (password) {
    const { error: pwError } = await admin.auth.admin.updateUserById(profileId, {
      password,
    });
    if (pwError) return fail(pwError.message);
  }

  const linkError = await linkTeam(admin, id, teamId);
  if (linkError) return fail(linkError);

  revalidatePath("/admin/managers");
  revalidatePath("/admin/teams");
  return ok;
}

export async function deleteManager(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();

  // DeleteButton submits the value under `id`; here it carries the profile_id.
  const profileId = String(formData.get("id") ?? "");
  if (!profileId) return fail("Missing profile id.");

  const admin = createAdminClient();

  // Deleting the auth user cascades: auth.users → profiles → managers.
  // teams.manager_id is ON DELETE SET NULL, so the team is freed automatically.
  const { error } = await admin.auth.admin.deleteUser(profileId);
  if (error) return fail(error.message);

  revalidatePath("/admin/managers");
  revalidatePath("/admin/teams");
  return ok;
}
