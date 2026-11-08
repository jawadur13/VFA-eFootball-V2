"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/database.types";

/**
 * The browser-side client, used for Storage uploads and for the live auction
 * (`src/features/auction-live`), whose bids, ticks and Realtime go straight to
 * Supabase so the auction costs no Vercel server time.
 *
 * Everything else goes through a server action, but a file has to travel from
 * the browser to Storage directly — routing megabytes through a server action
 * would double the transfer for no benefit. It reads the same session cookie
 * the proxy refreshes, so Storage RLS applies exactly as it does on the server:
 * a manager can write to their own club's folder and nowhere else.
 */
let client: ReturnType<typeof createBrowserClient<Database>> | null = null;

export function browserClient() {
  if (client) return client;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase is not configured in the browser.");

  client = createBrowserClient<Database>(url, key);
  return client;
}
