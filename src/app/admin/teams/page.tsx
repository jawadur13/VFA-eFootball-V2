import Link from "next/link";
import { requireAdmin, can } from "@/server/auth";
import { Button } from "@/components/ui/button";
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
import { TeamDialog } from "./team-dialog";
import { StatusToggle } from "@/components/admin/status-toggle";
import { setTeamStatus } from "./actions";
import { PageHeader } from "@/components/ui/page-header";
import {
  FilterBar,
  FilterSelect,
  SearchInput,
  SortHeader,
} from "@/components/ui/filters";
import { EmptyState } from "@/components/public/empty-state";
import { likePattern, parseListParams } from "@/lib/list-params";

export const metadata = { title: "Teams — VFA Admin" };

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

  const { data: teams } = await query.order(sort, { ascending });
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

      <FilterBar params={["q", "status"]}>
        <SearchInput placeholder="Search clubs" />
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

      <div className="overflow-x-auto rounded-xl bg-bg-elev shadow-e1">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>
                <SortHeader field="name">Name</SortHeader>
              </TableHead>
              <TableHead>
                <SortHeader field="short_name">Short</SortHeader>
              </TableHead>
              <TableHead>Manager</TableHead>
              <TableHead className="w-24 sticky right-0 bg-bg-elev shadow-[-8px_0_8px_-8px_rgba(0,0,0,.4)] text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {teams && teams.length > 0 ? (
              teams.map((team) => (
                <TableRow key={team.id}>
                  <TableCell className="font-medium text-fg">
                    <span className="flex items-center gap-2">
                      {team.name}
                      {team.status === "retired" ? (
                        <Badge variant="outline">Inactive</Badge>
                      ) : null}
                    </span>
                  </TableCell>
                  <TableCell className="text-fg-muted">{team.short_name}</TableCell>
                  <TableCell className="text-fg-muted">
                    {team.manager_id ? "Assigned" : "—"}
                  </TableCell>
                  <TableCell className="sticky right-0 bg-bg-elev shadow-[-8px_0_8px_-8px_rgba(0,0,0,.4)]">
                    <div className="flex justify-end gap-1">
                      {/* Where a season actually starts. */}
                      <Button asChild variant="ghost" size="sm">
                        <Link href={`/admin/teams/${team.id}/squad`}>Squad</Link>
                      </Button>
                      <TeamDialog team={team} />
                      <StatusToggle
                        action={setTeamStatus}
                        id={team.id}
                        label={team.name}
                        retired={team.status === "retired"}
                        noun="club"
                        words="deactivate"
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={4} className="p-0">
                  <EmptyState>
                    {filtered
                      ? "No club matches that. Try a shorter search, or clear the filters."
                      : "No teams yet. Create your first team to get started."}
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
