"use server";

import { redirect } from "next/navigation";
import { authedClient } from "@/server/db";
import { LOGIN_LIMIT, LOGIN_WINDOW_MS } from "@/server/limits";
import { rateLimit, clearRateLimit, clientKey } from "@/server/rate-limit";

export type LoginState = { error: string | null };

/**
 * Sign in with email + password. On success, redirects by role:
 * admin → /admin, manager → /dashboard.
 */
export async function login(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Email and password are required." };
  }

  // Ten attempts per quarter hour from one address. A person who mistypes
  // their password never notices; a script does immediately.
  const key = await clientKey("login");
  const limited = rateLimit(key, LOGIN_LIMIT, LOGIN_WINDOW_MS);
  if (!limited.ok) {
    return {
      error: `Too many sign-in attempts. Try again in ${Math.ceil(limited.retryAfter / 60)} minute(s).`,
    };
  }

  const supabase = await authedClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    return { error: "Invalid email or password." };
  }

  // A correct password clears the counter, so one bad day costs nothing.
  clearRateLimit(key);

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .single();

  redirect(profile?.role === "admin" ? "/admin" : "/dashboard");
}

/**
 * Sign the current user out and return to the login page.
 */
export async function logout(): Promise<void> {
  const supabase = await authedClient();
  await supabase.auth.signOut();
  redirect("/login");
}
