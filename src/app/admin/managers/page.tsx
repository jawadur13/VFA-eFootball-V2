import { requireAdmin, can } from "@/server/auth";
import { authedClient } from "@/server/db";
import { NoAccess } from "@/components/admin/no-access";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ManagerDialog } from "./manager-dialog";
import { StatusToggle } from "@/components/admin/status-toggle";
import { setManagerStatus } from "./actions";
import { PageHeader } from "@/components/ui/page-header";
import {
  FilterBar,
  FilterSelect,
  SearchInput,
  SortHeader,
} from "@/components/ui/filters";
import { EmptyState } from "@/components/public/empty-state";
import { likePattern, parseListParams } from "@/lib/list-params";

export const metadata = { title: "Managers — VFA Admin" };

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

  const [{ data: managers }, { data: teams }] = await Promise.all([
    query.order(sort, { ascending, nullsFirst: false }),
    supabase.from("teams").select("id, name, status").order("name"),
  ]);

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

      <FilterBar params={["q", "status"]}>
        <SearchInput placeholder="Search managers" />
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

      <div className="overflow-x-auto rounded-xl bg-bg-elev shadow-e1">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>
                <SortHeader field="name">Name</SortHeader>
              </TableHead>
              <TableHead>
                <SortHeader field="nickname">Nickname</SortHeader>
              </TableHead>
              <TableHead>Team</TableHead>
              <TableHead className="w-24 sticky right-0 bg-bg-elev shadow-[-8px_0_8px_-8px_rgba(0,0,0,.4)] text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {managers && managers.length > 0 ? (
              managers.map((manager) => {
                const team = Array.isArray(manager.teams)
                  ? manager.teams[0]
                  : manager.teams;
                return (
                  <TableRow key={manager.id}>
                    <TableCell className="font-medium text-fg">
                      <span className="flex items-center gap-2">
                        {manager.name}
                        {manager.status === "retired" ? (
                          <Badge variant="outline">Retired</Badge>
                        ) : null}
                      </span>
                    </TableCell>
                    <TableCell className="text-fg-muted">
                      {manager.nickname ?? "—"}
                    </TableCell>
                    <TableCell className="text-fg-muted">{team?.name ?? "—"}</TableCell>
                    <TableCell className="sticky right-0 bg-bg-elev shadow-[-8px_0_8px_-8px_rgba(0,0,0,.4)]">
                      <div className="flex justify-end gap-1">
                        <ManagerDialog
                          teams={teamOptions}
                          manager={{
                            id: manager.id,
                            name: manager.name,
                            nickname: manager.nickname,
                            bio: manager.bio,
                            team_id: team?.id ?? null,
                            photo_url: manager.photo_url,
                          }}
                        />
                        <StatusToggle
                          action={setManagerStatus}
                          id={manager.id}
                          label={manager.name}
                          retired={manager.status === "retired"}
                          noun="manager"
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={4} className="p-0">
                  <EmptyState>
                    {filtered
                      ? "No manager matches that. Try a shorter search, or clear the filters."
                      : "No managers yet. Create one to give a team owner a login."}
                  </EmptyState>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
