import { requireAdmin, can } from "@/server/auth";
import { authedClient } from "@/server/db";
import { NoAccess } from "@/components/admin/no-access";
import { getCurrentSeason } from "@/server/public/seasons";
import { PageHeader } from "@/components/ui/page-header";
import { CompetitionsTable } from "./competitions-table";

export const metadata = { title: "Competitions" };

export default async function AdminCompetitionsPage() {
  const actor = await requireAdmin();
  if (!can(actor, "competitions.manage"))
    return <NoAccess capability="competitions.manage" />;
  const supabase = await authedClient();
  const season = await getCurrentSeason();

  const { data: competitions } = await supabase
    .from("competitions")
    .select("id, code, name, slug, format, status")
    .eq("season_id", season?.id ?? "00000000-0000-0000-0000-000000000000")
    .order("code");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Competitions"
        description="Configure format, participants, stages and fixtures for each of the four VFA competitions."
      />

      <CompetitionsTable competitions={competitions ?? []} />
    </div>
  );
}
