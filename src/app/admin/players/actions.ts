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

type Position = Database["public"]["Enums"]["player_position"];
const POSITIONS: Position[] = ["GK", "DF", "MF", "FW"];

function parsePosition(value: string): Position | null {
  return POSITIONS.includes(value as Position) ? (value as Position) : null;
}

function parseIntOrNull(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isInteger(n) ? n : null;
}

export async function createPlayer(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();

  const teamId = String(formData.get("team_id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const position = parsePosition(String(formData.get("position") ?? ""));
  const jersey = parseIntOrNull(String(formData.get("jersey_no") ?? ""));
  const rating = parseIntOrNull(String(formData.get("rating") ?? ""));

  if (!teamId) return fail("Team is required.");
  if (!name) return fail("Player name is required.");
  if (!position) return fail("Valid position is required.");

  const { error } = await supabase.from("players").insert({
    team_id: teamId,
    name,
    position,
    jersey_no: jersey,
    rating,
  });

  if (error) return fail(error.message);

  revalidatePath("/admin/players");
  return ok;
}

export async function updatePlayer(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();

  const id = String(formData.get("id") ?? "");
  const teamId = String(formData.get("team_id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const position = parsePosition(String(formData.get("position") ?? ""));
  const jersey = parseIntOrNull(String(formData.get("jersey_no") ?? ""));
  const rating = parseIntOrNull(String(formData.get("rating") ?? ""));

  if (!id) return fail("Missing player id.");
  if (!teamId) return fail("Team is required.");
  if (!name) return fail("Player name is required.");
  if (!position) return fail("Valid position is required.");

  const { error } = await supabase
    .from("players")
    .update({
      team_id: teamId,
      name,
      position,
      jersey_no: jersey,
      rating,
    })
    .eq("id", id);

  if (error) return fail(error.message);

  revalidatePath("/admin/players");
  return ok;
}

export async function deletePlayer(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();

  const id = String(formData.get("id") ?? "");
  if (!id) return fail("Missing player id.");

  const { error } = await supabase.from("players").delete().eq("id", id);
  if (error) return fail(error.message);

  revalidatePath("/admin/players");
  return ok;
}
