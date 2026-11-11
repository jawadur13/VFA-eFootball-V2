import {
  requireAdmin,
  can,
  GRANTABLE_CAPABILITIES,
  CAPABILITY_LABELS,
  type AdminCapability,
} from "@/server/auth";
import { authedClient } from "@/server/db";
import { NoAccess } from "@/components/admin/no-access";
import { AdminDialog } from "./admin-dialog";
import { SuperAdminToggle } from "./super-admin-toggle";
import { DeleteButton } from "@/components/delete-button";
import { deleteAdmin } from "./actions";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, SearchInput } from "@/components/ui/filters";
import { matchesText } from "@/lib/filter";
import { SearchNoMatches } from "@/components/ui/no-matches";

export const metadata = { title: "Admins" };

export default async function AdminAdminsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const q = ((await searchParams).q ?? "").trim();
  const actor = await requireAdmin();
  if (!can(actor, "admins.manage")) return <NoAccess capability="admins.manage" />;
  const supabase = await authedClient();

  const [{ data: profiles }, { data: grants }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, display_name, role, is_owner, is_super_admin, created_at")
      .eq("role", "admin")
      .order("created_at"),
    supabase.from("admin_capabilities").select("profile_id, capability"),
  ]);

  const byProfile = new Map<string, AdminCapability[]>();
  for (const grant of grants ?? []) {
    const list = byProfile.get(grant.profile_id) ?? [];
    list.push(grant.capability);
    byProfile.set(grant.profile_id, list);
  }

  const admins = (profiles ?? [])
    .filter((profile) => matchesText([profile.display_name], q))
    .sort((a, b) => {
      const tier =
        (b.is_owner ? 2 : b.is_super_admin ? 1 : 0) -
        (a.is_owner ? 2 : a.is_super_admin ? 1 : 0);
      return tier !== 0 ? tier : a.display_name.localeCompare(b.display_name);
    });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Admins"
        description="Each admin reaches only what they are given. Permissions are enforced by the database, not by hidden buttons — a revoked permission stops working on the next request even if someone kept the page open."
        action={
          <AdminDialog grantable={GRANTABLE_CAPABILITIES} labels={CAPABILITY_LABELS} />
        }
      />

      <FilterBar params={["q"]} search={<SearchInput placeholder="Search admins" />} />

      {admins.length === 0 && q && (profiles ?? []).length > 0 ? <SearchNoMatches query={q} noun="admins" /> : null}

      <div className="flex flex-col gap-4">
        {admins.map((admin) => {
          const capabilities = byProfile.get(admin.id) ?? [];
          const tier = admin.is_owner
            ? "Owner"
            : admin.is_super_admin
              ? "Super admin"
              : "Admin";
          const editable = !admin.is_owner && (actor.isOwner || !admin.is_super_admin);

          return (
            <Card key={admin.id}>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                <CardTitle className="flex flex-wrap items-center gap-2">
                  {admin.display_name}
                  <Badge
                    variant={
                      admin.is_owner
                        ? "default"
                        : admin.is_super_admin
                          ? "secondary"
                          : "outline"
                    }
                  >
                    {tier}
                  </Badge>
                  {admin.id === actor.id ? (
                    <span className="text-body font-normal text-fg-subtle">you</span>
                  ) : null}
                </CardTitle>
                <div className="flex flex-wrap items-center gap-1">
                  {actor.isOwner && !admin.is_owner ? (
                    <SuperAdminToggle
                      profileId={admin.id}
                      name={admin.display_name}
                      isSuperAdmin={admin.is_super_admin}
                    />
                  ) : null}
                  {editable ? (
                    <AdminDialog
                      admin={{
                        id: admin.id,
                        name: admin.display_name,
                        capabilities,
                      }}
                      grantable={GRANTABLE_CAPABILITIES}
                      labels={CAPABILITY_LABELS}
                    />
                  ) : null}
                  {editable && admin.id !== actor.id ? (
                    <DeleteButton
                      action={deleteAdmin}
                      id={admin.id}
                      label={admin.display_name}
                      description="Removes their login. Everything they did stays in the audit log."
                    />
                  ) : null}
                </div>
              </CardHeader>
              <CardContent>
                {admin.is_owner || admin.is_super_admin ? (
                  <p className="text-body text-fg-muted">
                    Holds every permission
                    {admin.is_owner
                      ? ", including reopening a closed season."
                      : " except reopening a closed season."}
                  </p>
                ) : capabilities.length === 0 ? (
                  <p className="text-body text-fg-subtle">
                    No permissions yet — they can sign in but cannot reach anything.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {capabilities.map((capability) => (
                      <Badge key={capability} variant="outline">
                        {CAPABILITY_LABELS[capability]}
                      </Badge>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
