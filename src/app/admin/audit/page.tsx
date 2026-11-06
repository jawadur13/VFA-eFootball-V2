import { requireAdmin, can } from "@/server/auth";
import { NoAccess } from "@/components/admin/no-access";
import { auditFacets, listAuditLog, resolveNames } from "@/server/admin/audit-log";
import { diffFields } from "@/lib/audit-diff";
import {
  actionPhrase,
  describeEntry,
  fieldLabel,
  formatValue,
  recordLabel,
} from "@/lib/audit-language";
import { formatLeague } from "@/lib/league-time";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterSelect, SearchInput } from "@/components/ui/filters";
import { EmptyState } from "@/components/public/empty-state";
import { Pagination, parsePage } from "@/components/public/pagination";
import { Badge } from "@/components/ui/badge";
import { DateRange } from "./date-range";

export const metadata = { title: "Activity log — VFA Admin" };

const when = {
  format: (value: string | Date) => formatLeague(value, "datetime"),
};

/**
 * Everything every admin has done, in plain words.
 *
 * The log stores what the code needed to write it — `team.update`, `teams`,
 * `short_name`, a UUID. That is the right thing to store and the wrong thing
 * to read, so every one of those is translated on the way out (see
 * lib/audit-language.ts). Nothing here is stored differently; the same rows
 * are simply read aloud.
 *
 * Behind `admins.manage`, which is also what the table's own RLS read policy
 * asks for — so this page and Postgres agree on who may read it rather than
 * the page being the only thing stopping anyone.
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

  // Depends on the rows, so it cannot join the pair above.
  const names = await resolveNames(rows);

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
        description="Who changed what, and what it was before. Every entry is written by the database as the change happens — nothing here can be edited or removed, including by whoever is reading it."
      />

      <FilterBar params={["q", "actor", "action", "entity", "from", "to"]}>
        <SearchInput placeholder="Search by admin, action or record" />
        <FilterSelect
          param="actor"
          allLabel="Anyone"
          label="Admin"
          options={facets.actors.map((name) => ({ value: name, label: name }))}
        />
        <FilterSelect
          param="action"
          allLabel="Anything they did"
          label="What they did"
          // The dropdown reads the same way the entries do, so picking one is
          // recognising a sentence rather than decoding a token.
          options={facets.actions.map((value) => ({
            value,
            label: actionPhrase(value).replace(/^./, (first) => first.toUpperCase()),
          }))}
          className="sm:w-64"
        />
        <FilterSelect
          param="entity"
          allLabel="Any kind of record"
          label="Kind of record"
          options={facets.entities.map((value) => ({
            value,
            label: recordLabel(value),
          }))}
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
            const described = describeEntry(row);
            // A match carries no name of its own, so fall back to the record
            // the entry points at — which resolveNames has already turned into
            // "Real Madrid v Juventus".
            const subject =
              described.subject ??
              (row.entityId ? (names.get(row.entityId) ?? null) : null);
            const sentence = described.sentence;

            /*
              Compared as they will be *read*, not as they are stored.

              Two values can differ in the record and say the same thing on
              screen — an absent field and a null one both read "nothing" — and
              a row saying "nothing → nothing" is worse than no row at all.
            */
            const changes = diffFields(row.before, row.after)
              .map((change) => ({
                field: change.field,
                before: formatValue(change.before, names),
                after: formatValue(change.after, names),
              }))
              .filter((change) => change.before !== change.after);

            return (
              <li
                key={row.id}
                data-slot="audit-entry"
                className="flex flex-col gap-3 rounded-xl bg-bg-elev p-4 shadow-e1"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="text-body text-fg">
                      {sentence}
                      {subject ? (
                        <>
                          {" — "}
                          <span className="font-medium">{subject}</span>
                        </>
                      ) : null}
                    </span>
                    <span className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{recordLabel(row.entity)}</Badge>
                      {changes.length > 0 ? (
                        <span className="text-small text-fg-subtle">
                          {changes.length} {changes.length === 1 ? "detail" : "details"}{" "}
                          changed
                        </span>
                      ) : null}
                    </span>
                  </div>
                  <time
                    dateTime={row.createdAt}
                    className="shrink-0 text-small tabular-nums text-fg-subtle"
                  >
                    {when.format(new Date(row.createdAt))}
                  </time>
                </div>

                {changes.length > 0 ? (
                  <div className="overflow-x-auto rounded-lg bg-bg-raised">
                    <table className="w-full text-small">
                      <thead>
                        <tr className="text-left text-fg-subtle">
                          <th className="px-3 py-2 font-medium">What</th>
                          <th className="px-3 py-2 font-medium">Was</th>
                          <th className="px-3 py-2 font-medium">Is now</th>
                        </tr>
                      </thead>
                      <tbody>
                        {changes.map((change) => (
                          <tr key={change.field} className="align-top">
                            <td className="px-3 py-2 font-medium text-fg-body">
                              {fieldLabel(change.field)}
                            </td>
                            <td className="max-w-64 px-3 py-2 break-words text-fg-muted">
                              {change.before}
                            </td>
                            <td className="max-w-64 px-3 py-2 break-words text-fg">
                              {change.after}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-small text-fg-subtle">
                    {row.before || row.after
                      ? "Nothing in the record itself changed."
                      : "This action does not keep a before-and-after."}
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
    </div>
  );
}
