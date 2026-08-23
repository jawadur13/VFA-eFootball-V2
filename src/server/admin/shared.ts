import "server-only";

import { rateLimit, clientKey } from "@/server/rate-limit";
import { reportError } from "@/server/observability";

/** The shape every admin form action returns. */
export type ActionResult = { error: string | null };

export const ok: ActionResult = { error: null };

export function fail(message: string): ActionResult {
  return { error: message };
}

/**
 * Run an admin action, turning thrown errors into a message the form can show.
 *
 * `requireCapability` throws, and Postgres raises when RLS or a guard refuses,
 * so this is the one place both become user-visible text instead of a crash.
 */
export async function guarded(
  run: () => Promise<ActionResult>,
): Promise<ActionResult> {
  // A ceiling on writes from one caller. Well above what a person clicking
  // through the admin panel produces, low enough that a runaway client stops
  // hammering the database.
  const limited = rateLimit(await clientKey("mutation"), 120, 60 * 1000);
  if (!limited.ok) {
    return fail("That is a lot of changes at once — give it a few seconds.");
  }

  try {
    return await run();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    // A refusal is an expected outcome, not a fault: RLS and the capability
    // guards raise on purpose, and logging those would bury the real ones.
    const expected =
      /permission|not authorized|row-level security|Only the owner|read-only/i.test(
        message,
      );
    if (!expected) reportError(error, { scope: "admin-action" });

    // Postgres prefixes raised messages; keep them readable in the UI.
    return fail(message.replace(/^.*\bERROR:\s*/, ""));
  }
}

/** Postgres unique-violation, so duplicates get a friendly message. */
export function isUniqueViolation(error: { code?: string } | null): boolean {
  return error?.code === "23505";
}
