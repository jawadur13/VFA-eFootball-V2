"use server";

import { revalidatePath } from "next/cache";
import {
  requireCapability,
  can,
  GRANTABLE_CAPABILITIES,
  type AdminCapability,
} from "@/server/auth";
import { authedClient, serviceClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { guarded, ok, fail, type ActionResult } from "@/server/admin/shared";
import { adminTargetError } from "@/server/admin/targets";

/**
 * Who may do what (D31/D35).
 *
 * Every guard here is convenience — `has_capability()` in Postgres refuses the
 * same things independently, so a bug in this file cannot widen anyone's reach.
 */

function parseCapabilities(formData: FormData): AdminCapability[] {
  const chosen = formData.getAll("capability").map(String);
  // Only ever accept the grantable set: season.close, season.reopen and
  // admins.manage come with a tier, never from a checkbox.
  return GRANTABLE_CAPABILITIES.filter((capability) => chosen.includes(capability));
}

function revalidateAdmins() {
  revalidatePath("/admin/admins");
  revalidatePath("/admin", "layout");
}

export async function createAdmin(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("admins.manage");

    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const password = String(formData.get("password") ?? "");
    const capabilities = parseCapabilities(formData);

    if (!name) return fail("Name is required.");
    if (!email) return fail("Login email is required.");
    if (password.length < 8) return fail("Password must be at least 8 characters.");

    // Nobody can hand out access they do not hold themselves.
    const overreach = capabilities.filter((capability) => !can(actor, capability));
    if (overreach.length > 0) {
      return fail("You cannot grant a permission you do not hold yourself.");
    }

    const service = serviceClient();

    const { data: created, error: authError } = await service.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (authError || !created.user) {
      return fail(authError?.message ?? "Could not create the login account.");
    }

    const { error: profileError } = await service.from("profiles").upsert({
      id: created.user.id,
      role: "admin",
      display_name: name,
    });
    if (profileError) {
      await service.auth.admin.deleteUser(created.user.id);
      return fail(profileError.message);
    }

    if (capabilities.length > 0) {
      const { error: capError } = await service.from("admin_capabilities").insert(
        capabilities.map((capability) => ({
          profile_id: created.user.id,
          capability,
          granted_by: actor.id,
        })),
      );
      if (capError) return fail(capError.message);
    }

    await writeAudit(actor, {
      action: "admin.create",
      entity: "profiles",
      entityId: created.user.id,
      after: { name, email, capabilities },
    });
    revalidateAdmins();
    return ok;
  });
}

export async function updateAdminCapabilities(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("admins.manage");
    const supabase = await authedClient();

    const profileId = String(formData.get("profile_id") ?? "");
    const name = String(formData.get("name") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const capabilities = parseCapabilities(formData);

    if (!profileId) return fail("Missing account id.");
    if (!name) return fail("Name is required.");
    if (password && password.length < 8)
      return fail("Password must be at least 8 characters.");

    const { data: target } = await supabase
      .from("profiles")
      .select("id, role, display_name, is_owner, is_super_admin")
      .eq("id", profileId)
      .maybeSingle();
    // A manager's login is not reached from here: no capabilities, no
    // password reset (audit L5).
    const targetError = adminTargetError(target);
    if (targetError || !target) return fail(targetError ?? "Account not found.");

    // The owner is fixed: they hold everything and nobody edits them.
    if (target.is_owner) return fail("The owner's access cannot be changed.");
    if (target.is_super_admin && !actor.isOwner)
      return fail("Only the owner can change a super admin.");

    const overreach = capabilities.filter((capability) => !can(actor, capability));
    if (overreach.length > 0) {
      return fail("You cannot grant a permission you do not hold yourself.");
    }

    const service = serviceClient();

    const { data: before } = await service
      .from("admin_capabilities")
      .select("capability")
      .eq("profile_id", profileId);

    const { error: nameError } = await service
      .from("profiles")
      .update({ display_name: name })
      .eq("id", profileId);
    if (nameError) return fail(nameError.message);

    // Replace the set outright — simpler to reason about than diffing, and the
    // audit entry records both sides.
    const { error: clearError } = await service
      .from("admin_capabilities")
      .delete()
      .eq("profile_id", profileId);
    if (clearError) return fail(clearError.message);

    if (capabilities.length > 0) {
      const { error: insertError } = await service.from("admin_capabilities").insert(
        capabilities.map((capability) => ({
          profile_id: profileId,
          capability,
          granted_by: actor.id,
        })),
      );
      if (insertError) return fail(insertError.message);
    }

    if (password) {
      const { error: passwordError } = await service.auth.admin.updateUserById(
        profileId,
        { password },
      );
      if (passwordError) return fail(passwordError.message);
    }

    await writeAudit(actor, {
      action: "admin.capabilities.update",
      entity: "profiles",
      entityId: profileId,
      before: { capabilities: (before ?? []).map((row) => row.capability) },
      after: { name, capabilities },
    });
    revalidateAdmins();
    return ok;
  });
}

/**
 * Promote or demote a super admin — owner only (D35).
 *
 * A super admin holds every capability implicitly, including closing a season,
 * which is why this is not a checkbox on the grid.
 */
export async function setSuperAdmin(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("admins.manage");
    if (!actor.isOwner) return fail("Only the owner can promote a super admin.");

    const profileId = String(formData.get("profile_id") ?? "");
    const promote = String(formData.get("super") ?? "") === "true";
    if (!profileId) return fail("Missing account id.");
    if (profileId === actor.id) return fail("You are the owner already.");

    const service = serviceClient();
    const { data: target } = await service
      .from("profiles")
      .select("role, display_name, is_owner")
      .eq("id", profileId)
      .maybeSingle();
    const targetError = adminTargetError(target);
    if (targetError || !target) return fail(targetError ?? "Account not found.");
    if (target.is_owner) return fail("The owner cannot be demoted.");

    const { error } = await service
      .from("profiles")
      .update({ is_super_admin: promote })
      .eq("id", profileId);
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: promote ? "admin.promote" : "admin.demote",
      entity: "profiles",
      entityId: profileId,
      after: { display_name: target.display_name, is_super_admin: promote },
    });
    revalidateAdmins();
    return ok;
  });
}

/** Remove an admin account entirely. Their audit trail survives them. */
export async function deleteAdmin(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("admins.manage");

    const profileId = String(formData.get("id") ?? "");
    if (!profileId) return fail("Missing account id.");
    if (profileId === actor.id) return fail("You cannot remove your own account.");

    const service = serviceClient();
    const { data: target } = await service
      .from("profiles")
      .select("role, display_name, is_owner, is_super_admin")
      .eq("id", profileId)
      .maybeSingle();
    // Deleting a manager's login is not an admins-page action (audit L5).
    const targetError = adminTargetError(target);
    if (targetError || !target) return fail(targetError ?? "Account not found.");
    if (target.is_owner) return fail("The owner cannot be removed.");
    if (target.is_super_admin && !actor.isOwner)
      return fail("Only the owner can remove a super admin.");

    // audit_log.actor_id is ON DELETE SET NULL, so what they did stays on record.
    const { error } = await service.auth.admin.deleteUser(profileId);
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "admin.delete",
      entity: "profiles",
      entityId: profileId,
      before: { display_name: target.display_name },
    });
    revalidateAdmins();
    return ok;
  });
}
