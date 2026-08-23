import "server-only";

import { authedClient } from "@/server/db";
import { likePattern } from "@/lib/list-params";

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
