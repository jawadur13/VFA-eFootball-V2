"use server";

import { invalidate } from "@/server/admin/invalidate";
import { requireCapability } from "@/server/auth";
import { authedClient, serviceClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { guarded, ok, fail, type ActionResult, dbFail, dbMessage } from "@/server/admin/shared";
import { managerTargetProfile } from "@/server/admin/targets";
import { bioOverLimitMessage } from "@/lib/limits";

/** The manager dialog's club Select uses this sentinel for "no club". */
const NO_TEAM = "__none__";

function parseTeamId(formData: FormData): string | null {
  const raw = String(formData.get("team_id") ?? "").trim();
  return !raw || raw === NO_TEAM ? null : raw;
}

function revalidateManagers() {
  invalidate(["managers", "teams"], ["/admin/managers", "/admin/teams", "/teams"]);
}

/**
 * Point a club at a manager.
 *
 * `teams.manager_id` is UNIQUE, so a manager holds at most one club and a club
 * at most one manager. Detach first, then attach, so handing a club over is a
 * single coherent step.
 */
async function linkTeam(
  service: ReturnType<typeof serviceClient>,
  managerId: string,
  teamId: string | null,
): Promise<string | null> {
  const { error: detachError } = await service
    .from("teams")
    .update({ manager_id: null })
    .eq("manager_id", managerId);
  if (detachError) return dbMessage(detachError);

  if (!teamId) return null;

  const { error: attachError } = await service
    .from("teams")
    .update({ manager_id: managerId })
    .eq("id", teamId);
  return attachError ? dbMessage(attachError) : null;
}

export async function createManager(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("managers.manage");

    const name = String(formData.get("name") ?? "").trim();
    const nickname = String(formData.get("nickname") ?? "").trim();
    const email = String(formData.get("email") ?? "")
      .trim()
      .toLowerCase();
    const password = String(formData.get("password") ?? "");
    const teamId = parseTeamId(formData);

    if (!name) return fail("Manager name is required.");
    if (!email) return fail("Login email is required.");
    if (password.length < 8) return fail("Password must be at least 8 characters.");

    // Creating a login needs the service key — a user's own token cannot do it.
    const service = serviceClient();

    const { data: created, error: authError } = await service.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (authError || !created.user) {
      return fail(authError?.message ?? "Could not create the login account.");
    }
    const userId = created.user.id;

    const { error: profileError } = await service.from("profiles").upsert({
      id: userId,
      role: "manager",
      display_name: nickname || name,
    });
    if (profileError) {
      await service.auth.admin.deleteUser(userId);
      return dbFail(profileError);
    }

    const { data: manager, error: managerError } = await service
      .from("managers")
      .insert({
        profile_id: userId,
        name,
        nickname: nickname || null,
        photo_url: String(formData.get("photo_url") ?? "").trim() || null,
      })
      .select("id")
      .single();
    if (managerError || !manager) {
      await service.auth.admin.deleteUser(userId);
      return fail(managerError ? dbMessage(managerError) : "Could not create the manager.");
    }

    if (teamId) {
      const linkError = await linkTeam(service, manager.id, teamId);
      if (linkError) return fail(linkError);
    }

    await writeAudit(actor, {
      action: "manager.create",
      entity: "managers",
      entityId: manager.id,
      after: { name, email, team_id: teamId },
    });
    revalidateManagers();
    return ok;
  });
}

export async function updateManager(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("managers.manage");

    const id = String(formData.get("id") ?? "");
    const name = String(formData.get("name") ?? "").trim();
    const nickname = String(formData.get("nickname") ?? "").trim();
    const bio = String(formData.get("bio") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const teamId = parseTeamId(formData);

    if (!id) return fail("Missing manager id.");
    if (!name) return fail("Manager name is required.");
    const bioProblem = bioOverLimitMessage(bio);
    if (bioProblem) return fail(bioProblem);
    if (password && password.length < 8)
      return fail("Password must be at least 8 characters.");

    const service = serviceClient();

    // The login this edit (and any password reset) touches is the manager
    // row's own, read here — never a profile id from the form (audit SEC-2).
    const { data: target, error: loadError } = await service
      .from("managers")
      .select("name, nickname, profile_id, profiles!inner(role)")
      .eq("id", id)
      .maybeSingle();
    if (loadError || !target) return fail("That manager no longer exists.");
    const resolved = managerTargetProfile(target);
    if ("error" in resolved) return fail(resolved.error);
    const profileId = resolved.profileId;
    const before = { name: target.name, nickname: target.nickname };

    const { error: managerError } = await service
      .from("managers")
      .update({
        name,
        nickname: nickname || null,
        bio: bio || null,
        photo_url: String(formData.get("photo_url") ?? "").trim() || null,
      })
      .eq("id", id);
    if (managerError) return dbFail(managerError);

    const { error: profileError } = await service
      .from("profiles")
      .update({ display_name: nickname || name })
      .eq("id", profileId);
    if (profileError) return dbFail(profileError);

    if (password) {
      const { error: passwordError } = await service.auth.admin.updateUserById(
        profileId,
        { password },
      );
      if (passwordError) return dbFail(passwordError);
    }

    const linkError = await linkTeam(service, id, teamId);
    if (linkError) return fail(linkError);

    await writeAudit(actor, {
      action: "manager.update",
      entity: "managers",
      entityId: id,
      before,
      after: { name, nickname, team_id: teamId },
    });
    revalidateManagers();
    return ok;
  });
}

/**
 * Managers are never deleted (D30). One who leaves is retired: their login and
 * profile page stay, their club is freed for the next manager, and archived
 * seasons still show them in charge (D44).
 */
export async function setManagerStatus(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("managers.manage");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    const status =
      String(formData.get("status") ?? "") === "retired" ? "retired" : "active";
    if (!id) return fail("Missing manager id.");

    const { error } = await supabase.from("managers").update({ status }).eq("id", id);
    if (error) return dbFail(error);

    // A retired manager releases their club so it can be handed over.
    if (status === "retired") {
      const service = serviceClient();
      const { error: releaseError } = await service
        .from("teams")
        .update({ manager_id: null })
        .eq("manager_id", id);
      if (releaseError) return dbFail(releaseError);
    }

    await writeAudit(actor, {
      action: status === "retired" ? "manager.retire" : "manager.reinstate",
      entity: "managers",
      entityId: id,
      after: { status },
    });
    revalidateManagers();
    return ok;
  });
}
