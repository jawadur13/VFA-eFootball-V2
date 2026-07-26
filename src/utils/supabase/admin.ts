import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;

/**
 * Privileged server-side Supabase client using the SECRET key.
 * BYPASSES Row-Level Security — use ONLY in trusted server code (Server
 * Actions / Route Handlers) after verifying the caller is an admin.
 * Never import this into client components.
 */
export function createAdminClient() {
  if (!secretKey) {
    throw new Error("SUPABASE_SECRET_KEY is not set");
  }
  return createClient<Database>(supabaseUrl!, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
