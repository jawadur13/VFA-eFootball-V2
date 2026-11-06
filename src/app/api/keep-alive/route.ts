import { createClient } from "@supabase/supabase-js";
import { redactOldIps } from "@/server/chat/log";
import { reportError } from "@/server/observability";

/**
 * Keeps the Supabase free tier from pausing.
 *
 * The free plan pauses a project after 7 days without activity, which was the
 * only reason to consider leaving Supabase at all (decision D13/D33 in
 * docs/audit/06-decisions-and-revised-plan.md). A daily touch removes the
 * problem entirely: this route runs one trivial query.
 *
 * Scheduled by `vercel.json`. Vercel Cron sends `Authorization: Bearer
 * $CRON_SECRET`. Without CRON_SECRET the route answers 503.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;

  // Fail closed: with no secret configured the route is not "open", it is off.
  if (!secret) {
    return new Response("Not configured", { status: 503 });
  }

  const authorization = request.headers.get("authorization");
  if (authorization !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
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
    // The detail goes to the error log, not to whoever called the URL.
    reportError(new Error(error.message), { scope: "cron:keep-alive.query" });
    return Response.json({ ok: false, error: "Keep-alive failed" }, { status: 500 });
  }

  /*
    While it is here: clear the IP off chat rows older than 150 days.

    Hung off this cron rather than given its own, because a second schedule is a
    second thing that can quietly stop running — and a retention rule nobody
    notices has stopped is not a retention rule. This one either runs with the
    keep-alive or the keep-alive is already broken and visible.

    A failure here does not fail the route, but it is reported. The point of this endpoint is to
    keep the database awake; it has already done that by the time this runs, and
    reporting failure would make an alert fire about the wrong thing.
  */
  let redacted: number | null = null;
  try {
    redacted = await redactOldIps();
  } catch (redactError) {
    // Not silent: ERROR_WEBHOOK_URL fires, so a retention job that has stopped
    // working is noticed rather than discovered months later.
    reportError(redactError, { scope: "cron:keep-alive.redact-ip" });
  }

  return Response.json({ ok: true, ms: Date.now() - started, redacted });
}
