import "server-only";

import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Database } from "@/lib/database.types";

/**
 * The only place a database client is constructed.
 *
 * Pages and components never import from here — they call the named functions in
 * `src/server/public/*` and `src/server/admin/*`. That seam is what makes the
 * caching work in P6 possible and a backend change cheap.
 * See docs/audit/14-build-execution-plan.md §4.
 */

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

function assertConfigured(): { url: string; key: string } {
  if (!url || !publishableKey) {
    throw new Error(
      "Supabase is not configured — set NEXT_PUBLIC_SUPABASE_URL and " +
        "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local",
    );
  }
  return { url, key: publishableKey };
}

/**
 * Anonymous, **cookie-free** client for public reads.
 *
 * Deliberately does not touch cookies: a `use cache` scope cannot read them, so
 * keeping public reads cookie-free is what will let them be cached without a
 * rewrite (Next 16 caching rules).
 */
export function publicClient() {
  const { url: u, key } = assertConfigured();
  return createClient<Database>(u, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: fetchWithTimeout },
  });
}

/**
 * Public reads give up after 10 s, so a stuck Supabase call ends in the error
 * page instead of holding the page (and the function) until the platform's own
 * limit (docs/18, speed phase 5). Admin and service clients keep no limit:
 * some of their calls (closing a season) are long by design.
 */
export const PUBLIC_READ_TIMEOUT_MS = 10_000;

function fetchWithTimeout(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const timeout = AbortSignal.timeout(PUBLIC_READ_TIMEOUT_MS);
  const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
  return fetch(input, { ...init, signal });
}

/**
 * RLS-scoped to the signed-in user. Every write goes through this, so Postgres
 * gets the final say on what the caller may touch.
 */
export async function authedClient() {
  const { url: u, key } = assertConfigured();
  const cookieStore = await cookies();

  return createServerClient<Database>(u, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Called from a Server Component — the proxy refreshes the session.
        }
      },
    },
  });
}

/**
 * Service-key client. **Bypasses RLS.** Only for work the user's own token
 * cannot do: creating auth users, writing the audit log, and bulk fixture
 * generation. Never import this into a client component.
 */
export function serviceClient() {
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secretKey) {
    throw new Error("SUPABASE_SECRET_KEY is not set");
  }
  return createClient<Database>(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
