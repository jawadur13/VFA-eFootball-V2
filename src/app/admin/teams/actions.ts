"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { slugify } from "@/lib/utils";

export type ActionResult = { error: string | null };

const ok: ActionResult = { error: null };
function fail(message: string): ActionResult {
  return { error: message };
}

/**
 * Create a team. Admin only (RLS also enforces this server-side).
 */
export async function createTeam(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();

  const name = String(formData.get("name") ?? "").trim();
  const shortName = String(formData.get("short_name") ?? "").trim();
  const founded = String(formData.get("founded") ?? "").trim();

  if (!name || !shortName) {
    return fail("Name and short name are required.");
  }

  const { error } = await supabase.from("teams").insert({
    name,
    short_name: shortName,
    slug: slugify(name),
    founded: founded || null,
  });

  if (error) {
    return fail(
      error.code === "23505"
        ? "A team with that name already exists."
        : error.message,
    );
  }

  revalidatePath("/admin/teams");
  return ok;
}

/**
 * Update a team's core fields (admin can edit everything).
 */
export async function updateTeam(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();

  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const shortName = String(formData.get("short_name") ?? "").trim();
  const founded = String(formData.get("founded") ?? "").trim();
  const bio = String(formData.get("bio") ?? "").trim();

  if (!id) return fail("Missing team id.");
  if (!name || !shortName) return fail("Name and short name are required.");

  const { error } = await supabase
    .from("teams")
    .update({
      name,
      short_name: shortName,
      slug: slugify(name),
      founded: founded || null,
      bio: bio || null,
    })
    .eq("id", id);

  if (error) {
    return fail(
      error.code === "23505"
        ? "A team with that name already exists."
        : error.message,
    );
  }

  revalidatePath("/admin/teams");
  return ok;
}

/**
 * Delete a team. Cascades to players/rosters via FK.
 */
export async function deleteTeam(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();

  const id = String(formData.get("id") ?? "");
  if (!id) return fail("Missing team id.");

  const { error } = await supabase.from("teams").delete().eq("id", id);
  if (error) return fail(error.message);

  revalidatePath("/admin/teams");
  return ok;
}
