import "server-only";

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
  try {
    return await run();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // Postgres prefixes raised messages; keep them readable in the UI.
    return fail(message.replace(/^.*\bERROR:\s*/, ""));
  }
}

/** Postgres unique-violation, so duplicates get a friendly message. */
export function isUniqueViolation(error: { code?: string } | null): boolean {
  return error?.code === "23505";
}
