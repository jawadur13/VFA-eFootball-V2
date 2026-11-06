import "server-only";

import { unstable_rethrow } from "next/navigation";
import { rateLimit, clientKey } from "@/server/rate-limit";
import { MUTATION_LIMIT, MUTATION_WINDOW_MS } from "@/server/limits";
import { reportError } from "@/server/observability";

/** The shape every admin form action returns. */
export type ActionResult = { error: string | null };

export const ok: ActionResult = { error: null };

export function fail(message: string): ActionResult {
  return { error: message };
}

/** What anyone sees when something fails that we did not plan a sentence for. */
export const GENERIC_ERROR =
  "Something went wrong on our side. Try again, and tell an admin if it keeps happening.";

/** The capability and RLS refusals, which are worded for people already. */
const PLAIN_REFUSAL =
  /permission|not authorized|row-level security|Only the owner|read-only/i;

/**
 * The sentence for a thrown error.
 *
 * Three kinds reach here. A refusal (`requireCapability`, RLS) is already a
 * sentence. A `raise exception` in our own SQL (code P0001) is written for the
 * person who sees it, so it is kept, minus Postgres's `ERROR:` prefix. Anything
 * else — a constraint name, a missing env var, a failed read — is for the log,
 * not the form.
 */
function describe(error: unknown): { message: string; expected: boolean } {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error !== null && "message" in error
        ? String((error as { message: unknown }).message)
        : "";
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code: unknown }).code)
      : "";

  const text = raw.replace(/^.*\bERROR:\s*/, "");
  if (code === "42501" || PLAIN_REFUSAL.test(raw)) {
    return {
      message: code === "42501" ? "You do not have permission to do that." : text,
      expected: true,
    };
  }
  if (code === "P0001" && text) return { message: text, expected: true };
  return { message: GENERIC_ERROR, expected: false };
}

/**
 * Run an admin action, turning thrown errors into a message the form can show.
 *
 * `requireCapability` throws, and Postgres raises when RLS or a guard refuses,
 * so this is the one place both become user-visible text instead of a crash.
 *
 * Next's own control-flow signals (`redirect()` to /login when the session has
 * expired, `notFound()`) are thrown too, and must travel on: caught here they
 * would be shown to the admin as the text "NEXT_REDIRECT".
 */
export async function guarded(
  run: () => Promise<ActionResult>,
): Promise<ActionResult> {
  // A ceiling on writes from one caller. Well above what a person clicking
  // through the admin panel produces, low enough that a runaway client stops
  // hammering the database.
  const limited = rateLimit(
    await clientKey("mutation"),
    MUTATION_LIMIT,
    MUTATION_WINDOW_MS,
  );
  if (!limited.ok) {
    return fail("That is a lot of changes at once — give it a few seconds.");
  }

  try {
    return await run();
  } catch (error) {
    unstable_rethrow(error);

    const { message, expected } = describe(error);
    // A refusal is an expected outcome, not a fault: RLS and the capability
    // guards raise on purpose, and logging those would bury the real ones.
    if (!expected) reportError(error, { scope: "admin-action" });
    return fail(message);
  }
}

/** Postgres unique-violation, so duplicates get a friendly message. */
export function isUniqueViolation(error: { code?: string } | null): boolean {
  return error?.code === "23505";
}
