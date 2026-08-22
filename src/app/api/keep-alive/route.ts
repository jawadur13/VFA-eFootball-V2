import { createClient } from "@supabase/supabase-js";

/**
 * Keeps the Supabase free tier from pausing.
 *
 * The free plan pauses a project after 7 days without activity, which was the
 * only reason to consider leaving Supabase at all (decision D13/D33 in
 * docs/audit/06-decisions-and-revised-plan.md). A daily touch removes the
 * problem entirely: this route runs one trivial query.
 *
 * Scheduled by `vercel.json`. Vercel Cron sends `Authorization: Bearer
 * $CRON_SECRET`, so the route stays private when the secret is configured.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;

  if (secret) {
    const authorization = request.headers.get("authorization");
    if (authorization !== `Bearer ${secret}`) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    return Response.json({ error: "Supabase is not configured" }, { status: 500 });
  }

  const started = Date.now();
  const supabase = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Cheapest possible read that still counts as database activity.
  const { error } = await supabase
    .from("seasons")
    .select("id", { count: "exact", head: true });

  if (error) {
    return Response.json({ ok: false, error: error.message }, { status: 500 });
  }

  return Response.json({ ok: true, ms: Date.now() - started });
}
