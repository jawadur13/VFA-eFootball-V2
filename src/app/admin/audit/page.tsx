import { requireAdmin, can } from "@/server/auth";
import { NoAccess } from "@/components/admin/no-access";
import { auditFacets, listAuditLog, PER_PAGE } from "@/server/admin/audit-log";
import { diffFields } from "@/lib/audit-diff";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterSelect, SearchInput } from "@/components/ui/filters";
import { EmptyState } from "@/components/public/empty-state";
import { Pagination, parsePage } from "@/components/public/pagination";
import { Badge } from "@/components/ui/badge";
import { DateRange } from "./date-range";

export const metadata = { title: "Activity log — VFA Admin" };

const when = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
});

/** A value from `before`/`after`, short enough to sit in a table cell. */
function Value({ value }: { value: unknown }) {
  if (value === null || value === undefined) {
    return <span className="text-fg-subtle">empty</span>;
  }
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return (
    <span className="break-words">
      {text.length > 120 ? `${text.slice(0, 120)}…` : text}
    </span>
  );
}

/**
 * Everything every admin has done.
 *
 * Behind `admins.manage`, which is also what the database's own read policy on
 * the table asks for — so this page and Postgres agree on who may read it
 * rather than the page being the only thing stopping anyone.
 */
export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    actor?: string;
    action?: string;
    entity?: string;
    from?: string;
    to?: string;
    page?: string;
  }>;
}) {
  const actor = await requireAdmin();
  if (!can(actor, "admins.manage")) return <NoAccess capability="admins.manage" />;

  const params = await searchParams;
  const page = parsePage(params.page);

  const [{ rows, hasMore }, facets] = await Promise.all([
    listAuditLog({ ...params, page }),
    auditFacets(),
  ]);

  const filtered = Boolean(
    params.q ||
    params.actor ||
    params.action ||
    params.entity ||
    params.from ||
    params.to,
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Activity log"
        description="Every change an admin has made, with what the record looked like before and after. The log is written by the database and cannot be edited from here — including by whoever is reading it."
      />

      <FilterBar params={["q", "actor", "action", "entity", "from", "to"]}>
        <SearchInput placeholder="Search actions, admins, records" />
        <FilterSelect
          param="actor"
          allLabel="Any admin"
          label="Admin"
          options={facets.actors.map((name) => ({ value: name, label: name }))}
        />
        <FilterSelect
          param="action"
          allLabel="Any action"
          label="Action"
          options={facets.actions.map((name) => ({ value: name, label: name }))}
          className="sm:w-60"
        />
        <FilterSelect
          param="entity"
          allLabel="Anything"
          label="Record type"
          options={facets.entities.map((name) => ({ value: name, label: name }))}
        />
        <DateRange />
      </FilterBar>

      {facets.partial ? (
        <p className="text-small text-fg-subtle">
          The dropdowns list what appears in the most recent 2,000 entries. The search box
          is not limited that way — use it to reach anything older.
        </p>
      ) : null}

      {rows.length === 0 ? (
        <EmptyState>
          {filtered
            ? "Nothing in the log matches those filters."
            : "Nothing has been recorded yet. Entries appear here as admins make changes."}
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((row) => {
            const changes = diffFields(row.before, row.after);
            return (
              <li
                key={row.id}
                data-slot="audit-entry"
                className="flex flex-col gap-3 rounded-xl bg-bg-elev p-4 shadow-e1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">{row.action}</Badge>
                    <span className="text-body text-fg">{row.actorName}</span>
                    <span className="text-small text-fg-subtle">
                      {row.entity}
                      {row.entityId ? ` · ${row.entityId}` : ""}
                    </span>
                  </span>
                  <time
                    dateTime={row.createdAt}
                    className="text-small text-fg-subtle tabular-nums"
                  >
                    {when.format(new Date(row.createdAt))}
                  </time>
                </div>

                {changes.length > 0 ? (
                  <div className="overflow-x-auto rounded-lg bg-bg-raised">
                    <table className="w-full text-small">
                      <thead>
                        <tr className="text-left text-fg-subtle">
                          <th className="px-3 py-2 font-medium">Field</th>
                          <th className="px-3 py-2 font-medium">Before</th>
                          <th className="px-3 py-2 font-medium">After</th>
                        </tr>
                      </thead>
                      <tbody>
                        {changes.map((change) => (
                          <tr key={change.field} className="align-top">
                            <td className="px-3 py-2 font-medium text-fg-body">
                              {change.field}
                            </td>
                            <td className="px-3 py-2 text-fg-muted">
                              <Value value={change.before} />
                            </td>
                            <td className="px-3 py-2 text-fg">
                              <Value value={change.after} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-small text-fg-subtle">
                    {row.before || row.after
                      ? "Recorded, but nothing in the record differed."
                      : "No before-and-after was captured for this action."}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <Pagination
        basePath="/admin/audit"
        page={page}
        hasMore={hasMore}
        params={{
          q: params.q,
          actor: params.actor,
          action: params.action,
          entity: params.entity,
          from: params.from,
          to: params.to,
        }}
      />

      {rows.length > 0 ? (
        <p className="text-small text-fg-subtle">
          Showing {rows.length} of a page of {PER_PAGE}.
        </p>
      ) : null}
    </div>
  );
}
