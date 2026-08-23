import "server-only";

/**
 * Where a server-side failure goes.
 *
 * One function, so adding Sentry later is a change in this file rather than a
 * sweep through every action. Until then it writes one structured line per
 * failure — greppable in the platform's log viewer, which is what actually
 * exists today — and posts to `ERROR_WEBHOOK_URL` when one is configured.
 *
 * Reporting must never break the thing it is reporting on, so every failure
 * here is swallowed.
 */

export type ErrorContext = {
  /** Where it happened: "action:season.close", "page:/teams/[slug]". */
  scope: string;
  /** Who was doing it, when that is known and not sensitive. */
  actorId?: string | null;
  extra?: Record<string, unknown>;
};

export function reportError(error: unknown, context: ErrorContext): void {
  const message = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? error.stack : undefined;

  const entry = {
    level: "error",
    at: new Date().toISOString(),
    scope: context.scope,
    actorId: context.actorId ?? null,
    message,
    ...context.extra,
  };

  // One line, so a log search finds it whole.
  console.error(JSON.stringify(entry));
  if (stack) console.error(stack);

  const webhook = process.env.ERROR_WEBHOOK_URL;
  if (!webhook) return;

  // Fire and forget: an unreachable webhook must not turn one failure into two.
  void fetch(webhook, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...entry, stack }),
  }).catch(() => {});
}
