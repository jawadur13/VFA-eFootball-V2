import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { loadSearchable } from "./search-rows";

/**
 * A stand-in for the Supabase client: each table holds `sizes[table]` rows,
 * and a query records its orders and ranges and answers with that slice,
 * capped at 1000 rows as PostgREST does.
 */
function fakeClient(sizes: Record<string, number>) {
  const log: { table: string; orders: [string, boolean][]; ranges: [number, number][] }[] = [];
  const client = {
    from(table: string) {
      const entry = { table, orders: [] as [string, boolean][], ranges: [] as [number, number][] };
      log.push(entry);
      const builder = {
        select: () => builder,
        eq: () => builder,
        order(column: string, options?: { ascending?: boolean }) {
          if (entry.ranges.length === 0) entry.orders.push([column, options?.ascending ?? true]);
          return builder;
        },
        range(from: number, to: number) {
          entry.ranges.push([from, to]);
          const end = Math.min(to + 1, from + 1000, sizes[table] ?? 0);
          const data = Array.from({ length: Math.max(0, end - from) }, (_, i) => ({ id: `${table}-${from + i}` }));
          return Promise.resolve({ data, error: null });
        },
      };
      return builder;
    },
  };
  return { client: client as unknown as SupabaseClient<Database>, log };
}

describe("loadSearchable", () => {
  it("reads every row past PostgREST's 1000-row cap", async () => {
    const { client } = fakeClient({ teams: 31, players: 2500, managers: 30, news: 1001 });
    const rows = await loadSearchable(client);
    expect(rows.players).toHaveLength(2500);
    expect(rows.players.at(-1)).toEqual({ id: "players-2499" });
    expect(rows.news).toHaveLength(1001);
    expect(rows.teams).toHaveLength(31);
    expect(rows.managers).toHaveLength(30);
  });

  it("orders deterministically, with an id tie-break", async () => {
    const { client, log } = fakeClient({ teams: 1, players: 1, managers: 1, news: 1 });
    await loadSearchable(client);
    const orders = Object.fromEntries(log.map((q) => [q.table, q.orders]));
    expect(orders.teams).toEqual([["name", true], ["id", true]]);
    expect(orders.players).toEqual([["name", true], ["id", true]]);
    expect(orders.managers).toEqual([["name", true], ["id", true]]);
    expect(orders.news).toEqual([["published_at", false], ["id", false]]);
  });
});
