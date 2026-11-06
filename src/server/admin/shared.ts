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

/** Refusals our own code throws, already worded for the person. */
const PLAIN_REFUSAL = /^(You do not have permission|Only the owner|Not authorized)/i;
/** The closed-season lock (0003_rls.sql) raises this with errcode check_violation. */
const SEASON_LOCK = /^Season is closed/;
/** Postgres's own wording for a refusal, which names tables and policies. */
const DB_REFUSAL = /permission denied|row-level security/i;

/** Shown when the database refuses on permissions, whatever it called the table. */
export const PERMISSION_ERROR = "You do not have permission to do that.";
/** Shown for a unique violation nobody wrote a more specific sentence for. */
export const DUPLICATE_ERROR = "That already exists.";

/**
 * The sentence for an error, thrown or returned.
 *
 * A `raise exception` in our own SQL (code P0001) is written for the person
 * who sees it, so it is kept, minus Postgres's `ERROR:` prefix. A refusal
 * from RLS or a privilege check becomes one permission sentence rather than
 * Postgres's text with a table name in it. Anything else — a constraint name,
 * a missing env var, a failed read — is for the log, not the form.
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
  if (code === "P0001" && text) return { message: text, expected: true };
  if (code === "23514" && SEASON_LOCK.test(text)) return { message: text, expected: true };
  if (code === "42501" || DB_REFUSAL.test(raw))
    return { message: PERMISSION_ERROR, expected: true };
  if (code === "23505") return { message: DUPLICATE_ERROR, expected: true };
  if (PLAIN_REFUSAL.test(raw)) return { message: text, expected: true };
  return { message: GENERIC_ERROR, expected: false };
}

/**
 * The sentence for a database error an action got back as `{ error }`.
 *
 * `guarded` only sees what is thrown; PostgREST returns its errors, so every
 * `if (error) return fail(error.message)` used to put Postgres text on the
 * form. Unexpected ones are reported, as `guarded` does.
 */
export function dbMessage(error: unknown): string {
  const { message, expected } = describe(error);
  if (!expected) reportError(error, { scope: "admin-action" });
  return message;
}

/** `fail(...)` for a database error: see `dbMessage`. */
export function dbFail(error: unknown): ActionResult {
  return fail(dbMessage(error));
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

    // A refusal is an expected outcome, not a fault: RLS and the capability
    // guards raise on purpose, and logging those would bury the real ones.
    return dbFail(error);
  }
}

/** Postgres unique-violation, so duplicates get a friendly message. */
export function isUniqueViolation(error: { code?: string } | null): boolean {
  return error?.code === "23505";
}
