import { requireAdmin, can } from "@/server/auth";
import { authedClient } from "@/server/db";
import { NoAccess } from "@/components/admin/no-access";
import { ManagerDialog } from "./manager-dialog";
import { ManagersTable } from "./managers-table";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterSelect, SearchInput } from "@/components/ui/filters";
import { likePattern, parseListParams } from "@/lib/list-params";
import { SearchNoMatches } from "@/components/ui/no-matches";

export const metadata = { title: "Managers" };

const SORTABLE = ["name", "nickname", "status"] as const;

export default async function AdminManagersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; sort?: string; dir?: string }>;
}) {
  const actor = await requireAdmin();
  if (!can(actor, "managers.manage")) return <NoAccess capability="managers.manage" />;
  const supabase = await authedClient();

  const raw = await searchParams;
  const { q, sort, ascending } = parseListParams(raw, { sortable: SORTABLE });

  let query = supabase
    .from("managers")
    .select("id, name, nickname, bio, status, photo_url, teams(id, name)");

  // Managers are as often known by their tag as by their name.
  if (q) {
    const pattern = likePattern(q);
    query = query.or(`name.ilike.${pattern},nickname.ilike.${pattern}`);
  }
  if (raw.status === "active" || raw.status === "retired") {
    query = query.eq("status", raw.status);
  }

  // `all`: every manager, unfiltered, so an empty search result can tell
  // "nothing matched" from "there is nothing yet".
  const [{ data: managers }, { data: teams }, { count: all }] = await Promise.all([
    query.order(sort, { ascending, nullsFirst: false }),
    supabase.from("teams").select("id, name, status").order("name"),
    supabase.from("managers").select("id", { count: "exact", head: true }),
  ]);
  const hasAny = (all ?? 0) > 0;

  const teamOptions = teams ?? [];
  const filtered = Boolean(q || raw.status);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Managers"
        description={
          <>
            {managers?.length ?? 0} manager{managers?.length === 1 ? "" : "s"}
            {filtered ? " matching" : ""}
          </>
        }
        action={<ManagerDialog teams={teamOptions} />}
      />

      <FilterBar params={["q", "status"]} search={<SearchInput placeholder="Search managers" />}>
        <FilterSelect
          param="status"
          allLabel="Active and retired"
          label="Status"
          options={[
            { value: "active", label: "Active only" },
            { value: "retired", label: "Retired only" },
          ]}
        />
      </FilterBar>

      {q && hasAny && (managers ?? []).length === 0 ? (
        <SearchNoMatches query={q} noun="managers" filtered={Boolean(raw.status)} />
      ) : (
        <ManagersTable
          teams={teamOptions}
          filtered={filtered && hasAny}
          sort={{ key: sort, dir: ascending ? "asc" : "desc" }}
          managers={(managers ?? []).map((manager) => ({
            id: manager.id,
            name: manager.name,
            nickname: manager.nickname,
            bio: manager.bio,
            status: manager.status,
            photo_url: manager.photo_url,
            team: (Array.isArray(manager.teams) ? manager.teams[0] : manager.teams) ?? null,
          }))}
        />
      )}
    </div>
  );
}
