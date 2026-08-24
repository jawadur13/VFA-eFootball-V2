import "server-only";

import { authedClient } from "@/server/db";
import { likePattern } from "@/lib/list-params";
import { collectIds } from "@/lib/audit-language";

/**
 * Reading the audit log.
 *
 * Every admin write records who did it, to what, and what the row looked like
 * before and after. Until now the only way to see any of that was the six most
 * recent entries on the overview, which answers "what just happened" and
 * nothing else — not "who changed that score", not "what did this admin do
 * last week", which are the questions an audit log exists for.
 *
 * The log is append-only and RLS restricts reading it to `admins.manage`, so
 * there is no writing here at all.
 */

export type AuditRow = {
  id: number;
  actorName: string;
  actorId: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  before: unknown;
  after: unknown;
  createdAt: string;
};

export type AuditFacets = {
  actors: string[];
  actions: string[];
  entities: string[];
  /** True when the facet lists were cut short — see FACET_WINDOW. */
  partial: boolean;
};

export type AuditQuery = {
  q?: string;
  actor?: string;
  action?: string;
  entity?: string;
  /** Inclusive, as `yyyy-mm-dd`. */
  from?: string;
  to?: string;
  page: number;
};

export const PER_PAGE = 50;

/**
 * How far back the filter dropdowns look.
 *
 * PostgREST has no `distinct`, so the options come from the most recent slice
 * rather than the whole table. A year-old action that has not happened since
 * would be missing from the dropdown — which is why the page says so, and why
 * the free-text search covers the same columns and is not limited this way.
 */
const FACET_WINDOW = 2000;

export async function listAuditLog(query: AuditQuery): Promise<{
  rows: AuditRow[];
  hasMore: boolean;
}> {
  const supabase = await authedClient();

  let request = supabase
    .from("audit_log")
    .select(
      "id, actor_id, actor_name, action, entity, entity_id, before, after, created_at",
    )
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });

  if (query.actor) request = request.eq("actor_name", query.actor);
  if (query.action) request = request.eq("action", query.action);
  if (query.entity) request = request.eq("entity", query.entity);

  // Whole days, in the reader's terms: "to 3 March" should include 3 March.
  if (query.from) request = request.gte("created_at", `${query.from}T00:00:00`);
  if (query.to) request = request.lte("created_at", `${query.to}T23:59:59.999`);

  const q = (query.q ?? "").trim();
  if (q) {
    const pattern = likePattern(q);
    request = request.or(
      [
        `actor_name.ilike.${pattern}`,
        `action.ilike.${pattern}`,
        `entity.ilike.${pattern}`,
        `entity_id.ilike.${pattern}`,
      ].join(","),
    );
  }

  // One more than a page, so "is there another" needs no count.
  const offset = (query.page - 1) * PER_PAGE;
  const { data } = await request.range(offset, offset + PER_PAGE);

  const rows = (data ?? []).map((row): AuditRow => ({
    id: row.id,
    actorId: row.actor_id,
    actorName: row.actor_name,
    action: row.action,
    entity: row.entity,
    entityId: row.entity_id,
    before: row.before,
    after: row.after,
    createdAt: row.created_at,
  }));

  return { rows: rows.slice(0, PER_PAGE), hasMore: rows.length > PER_PAGE };
}

/** What to offer in the dropdowns, from the recent window. */
export async function auditFacets(): Promise<AuditFacets> {
  const supabase = await authedClient();

  const { data } = await supabase
    .from("audit_log")
    .select("actor_name, action, entity")
    .order("created_at", { ascending: false })
    .limit(FACET_WINDOW);

  const rows = data ?? [];
  const unique = (values: string[]) => [...new Set(values)].sort();

  return {
    actors: unique(rows.map((row) => row.actor_name)),
    actions: unique(rows.map((row) => row.action)),
    entities: unique(rows.map((row) => row.entity)),
    partial: rows.length >= FACET_WINDOW,
  };
}

/**
 * The names behind the ids in a page of entries.
 *
 * The log stores ids, which identify a row exactly and tell a reader nothing:
 * "Club: nothing → a linked record" names neither the club nor the change. The
 * ids are all that was recorded, so the names have to be fetched now — one
 * `in` lookup per table, over the fifty rows on screen.
 *
 * A name that cannot be found is left out rather than guessed. A club deleted
 * since the entry was written genuinely has no name any more, and "a linked
 * record" is the honest answer for it.
 */
export async function resolveNames(
  rows: AuditRow[],
): Promise<ReadonlyMap<string, string>> {
  const ids = new Set<string>();
  for (const row of rows) {
    collectIds(row.before, ids);
    collectIds(row.after, ids);
    if (row.entityId) collectIds(row.entityId, ids);
  }
  if (ids.size === 0) return new Map();

  const wanted = [...ids];
  const supabase = await authedClient();

  /** Each table that an id in the log can point at, and what to call its rows. */
  const sources: { table: string; columns: string; label: (row: never) => string }[] = [
    { table: "teams", columns: "id, name", label: (row: { name: string }) => row.name },
    { table: "players", columns: "id, name", label: (row: { name: string }) => row.name },
    {
      table: "managers",
      columns: "id, name",
      label: (row: { name: string }) => row.name,
    },
    {
      table: "competitions",
      columns: "id, name",
      label: (row: { name: string }) => row.name,
    },
    { table: "seasons", columns: "id, name", label: (row: { name: string }) => row.name },
    {
      table: "gameweeks",
      columns: "id, number, name",
      label: (row: { number: number; name: string | null }) =>
        row.name ? `Gameweek ${row.number} — ${row.name}` : `Gameweek ${row.number}`,
    },
    {
      table: "profiles",
      columns: "id, display_name",
      label: (row: { display_name: string }) => row.display_name,
    },
    { table: "stages", columns: "id, name", label: (row: { name: string }) => row.name },
    { table: "groups", columns: "id, name", label: (row: { name: string }) => row.name },
    { table: "news", columns: "id, title", label: (row: { title: string }) => row.title },
    {
      // A match has no name of its own; the two clubs are its name.
      table: "matches",
      columns: "id, home:home_team_id(name), away:away_team_id(name)",
      label: (row: { home: { name: string } | null; away: { name: string } | null }) =>
        `${row.home?.name ?? "TBD"} v ${row.away?.name ?? "TBD"}`,
    },
  ] as never;

  const results = await Promise.all(
    sources.map((source) =>
      supabase
        // The table list is fixed above, never taken from a request.
        .from(source.table as "teams")
        .select(source.columns)
        .in("id", wanted),
    ),
  );

  const names = new Map<string, string>();
  results.forEach((result, index) => {
    for (const row of (result.data ?? []) as unknown as { id: string }[]) {
      // First table wins: ids are unique across the schema, so a second hit
      // would be a collision rather than a better answer.
      if (!names.has(row.id)) names.set(row.id, sources[index].label(row as never));
    }
  });

  return names;
}
