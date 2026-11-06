import "server-only";

type Res = { data: unknown; error: { message: string } | null };

/** A failed read must throw: a thrown "use cache" function is not cached, an empty one is. */
export function must<R extends Res>(res: R): NonNullable<R["data"]> {
  if (res.error) throw new Error(`Supabase read failed: ${res.error.message}`);
  return (res.data ?? []) as NonNullable<R["data"]>;
}

/** For `.maybeSingle()` reads, where null is a valid answer. */
export function mustMaybe<R extends Res>(res: R): R["data"] {
  if (res.error) throw new Error(`Supabase read failed: ${res.error.message}`);
  return res.data;
}
