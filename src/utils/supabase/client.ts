import { createBrowserClient } from "@supabase/ssr";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/**
 * Browser-side Supabase client (RLS-scoped to the signed-in user).
 * Use inside Client Components.
 */
export function createClient() {
  return createBrowserClient(supabaseUrl!, supabaseKey!);
}
