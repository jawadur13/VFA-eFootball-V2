import { requireAdmin, can } from "@/server/auth";
import { authedClient } from "@/server/db";
import { NoAccess } from "@/components/admin/no-access";
import { TeamDialog } from "./team-dialog";
import { TeamsTable } from "./teams-table";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterSelect, SearchInput } from "@/components/ui/filters";
import { likePattern, parseListParams } from "@/lib/list-params";
import { SearchNoMatches } from "@/components/ui/no-matches";

export const metadata = { title: "Teams" };

/** Ordering happens in the database, so it holds across the whole list. */
const SORTABLE = ["name", "short_name", "status"] as const;

export default async function AdminTeamsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; sort?: string; dir?: string }>;
}) {
  const actor = await requireAdmin();
  if (!can(actor, "teams.manage")) return <NoAccess capability="teams.manage" />;
  const supabase = await authedClient();

  const raw = await searchParams;
  const { q, sort, ascending } = parseListParams(raw, { sortable: SORTABLE });

  let query = supabase
    .from("teams")
    .select("id, name, short_name, founded, bio, manager_id, status, logo_url");

  // A club is found by either name — "Real Madrid" or "RMA" — because which
  // one you remember depends on where you last saw it.
  if (q) {
    const pattern = likePattern(q);
    query = query.or(`name.ilike.${pattern},short_name.ilike.${pattern}`);
  }
  if (raw.status === "active" || raw.status === "retired") {
    query = query.eq("status", raw.status);
  }

  // `all`: every club, unfiltered, so an empty search result can tell
  // "nothing matched" from "there is nothing yet".
  const [{ data: teams }, { count: all }] = await Promise.all([
    query.order(sort, { ascending }),
    supabase.from("teams").select("id", { count: "exact", head: true }),
  ]);
  const hasAny = (all ?? 0) > 0;
  const filtered = Boolean(q || raw.status);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Teams"
        description={
          <>
            {teams?.length ?? 0} team{teams?.length === 1 ? "" : "s"}
            {filtered ? " matching" : ""}
          </>
        }
        action={<TeamDialog />}
      />

      <FilterBar params={["q", "status"]} search={<SearchInput placeholder="Search clubs" />}>
        <FilterSelect
          param="status"
          allLabel="Active and inactive"
          label="Status"
          options={[
            { value: "active", label: "Active only" },
            { value: "retired", label: "Inactive only" },
          ]}
        />
      </FilterBar>

      {q && hasAny && (teams ?? []).length === 0 ? (
        <SearchNoMatches query={q} noun="clubs" filtered={Boolean(raw.status)} />
      ) : (
        <TeamsTable
          teams={teams ?? []}
          filtered={filtered && hasAny}
          sort={{ key: sort, dir: ascending ? "asc" : "desc" }}
        />
      )}
    </div>
  );
}
