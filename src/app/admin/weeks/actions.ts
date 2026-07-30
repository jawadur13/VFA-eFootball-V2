"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import type { Database } from "@/lib/database.types";

export type ActionResult = { error: string | null };

const ok: ActionResult = { error: null };
function fail(message: string): ActionResult {
  return { error: message };
}

type WeekStatus = Database["public"]["Enums"]["week_status"];

export async function createWeek(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();

  const number = Number(formData.get("number") ?? 0);
  const name = String(formData.get("name") ?? "").trim();
  const startDate = String(formData.get("start_date") ?? "").trim();
  const deadline = String(formData.get("deadline") ?? "").trim();

  if (!Number.isInteger(number) || number < 1)
    return fail("Week number must be a positive integer.");
  if (!startDate) return fail("Start date is required.");
  if (!deadline) return fail("Deadline is required.");

  const { error } = await supabase.from("competition_weeks").insert({
    number,
    name: name || null,
    start_date: startDate,
    deadline: new Date(deadline).toISOString(),
  });
  if (error) return fail(error.message);
  revalidatePath("/admin/weeks");
  return ok;
}

export async function updateWeek(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();

  const id = String(formData.get("id") ?? "");
  const number = Number(formData.get("number") ?? 0);
  const name = String(formData.get("name") ?? "").trim();
  const startDate = String(formData.get("start_date") ?? "").trim();
  const deadline = String(formData.get("deadline") ?? "").trim();
  const status = String(formData.get("status") ?? "active") as WeekStatus;

  if (!id) return fail("Missing week id.");
  if (!Number.isInteger(number) || number < 1)
    return fail("Week number must be a positive integer.");
  if (!startDate) return fail("Start date is required.");
  if (!deadline) return fail("Deadline is required.");

  const dbStatus = status === "completed" ? "completed" as const : "open" as const;

  const { error } = await supabase
    .from("competition_weeks")
    .update({
      number,
      name: name || null,
      start_date: startDate,
      deadline: new Date(deadline).toISOString(),
      status: dbStatus,
    })
    .eq("id", id);
  if (error) return fail(error.message);
  revalidatePath("/admin/weeks");
  return ok;
}

export async function deleteWeek(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();

  const id = String(formData.get("id") ?? "");
  if (!id) return fail("Missing week id.");

  // matches.week_id is ON DELETE SET NULL, so assigned matches are unassigned.
  const { error } = await supabase
    .from("competition_weeks")
    .delete()
    .eq("id", id);
  if (error) return fail(error.message);
  revalidatePath("/admin/weeks");
  return ok;
}
