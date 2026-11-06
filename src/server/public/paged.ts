import "server-only";

/**
 * Read every row of a query, a page at a time. PostgREST caps a response at
 * 1000 rows and truncates silently, so anything that must be complete pages.
 * The query must have a deterministic `.order()`.
 */
export async function fetchAll<T>(
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  size = 1000,
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await page(from, from + size - 1);
    if (error) throw new Error(`Supabase read failed: ${error.message}`);
    out.push(...(data ?? []));
    if (!data || data.length < size) return out;
  }
}
