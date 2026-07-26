import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import type { Database } from "@/lib/database.types";

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type UserRole = Database["public"]["Enums"]["user_role"];

/**
 * Returns the authenticated user's profile, or null if not signed in.
 * Uses getUser() (validates the token with Supabase) rather than getSession().
 */
export async function getProfile(): Promise<Profile | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  return profile ?? null;
}

/**
 * Require a signed-in user. Redirects to /login if not authenticated.
 */
export async function requireUser(): Promise<Profile> {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  return profile;
}

/**
 * Require an admin. Redirects to /login if anonymous, or / if wrong role.
 */
export async function requireAdmin(): Promise<Profile> {
  const profile = await requireUser();
  if (profile.role !== "admin") redirect("/");
  return profile;
}

/**
 * Require a manager. Redirects to /login if anonymous, or / if wrong role.
 */
export async function requireManager(): Promise<Profile> {
  const profile = await requireUser();
  if (profile.role !== "manager") redirect("/");
  return profile;
}
