import { notFound } from "next/navigation";
import { requireAdmin, can } from "@/server/auth";
import { authedClient } from "@/server/db";
import { NoAccess } from "@/components/admin/no-access";
import { PageHeader } from "@/components/ui/page-header";
import { SquadBuilder } from "./squad-builder";
import { SquadImport } from "./squad-import";

export const metadata = { title: "Squad — VFA Admin" };

/**
 * One club's squad, for the start of a season.
 *
 * VFA re-drafts every squad from nothing, so this is the screen that matters
 * most in the week a season begins: search the pool, click, done. The old
 * route — a dialog per player from the players list — is still there for
 * editing one person, but it is not a way to build sixteen squads.
 */
export default async function AdminSquadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const actor = await requireAdmin();
  if (!can(actor, "players.manage")) return <NoAccess capability="players.manage" />;

  const supabase = await authedClient();

  const [{ data: team }, { data: players }] = await Promise.all([
    supabase.from("teams").select("id, name, short_name").eq("id", id).maybeSingle(),
    supabase
      .from("players")
      .select("id, name, disambiguator, position, jersey_no, captain_rank")
      .eq("team_id", id)
      .order("jersey_no", { nullsFirst: false })
      .order("name"),
  ]);

  if (!team) notFound();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={{ href: "/admin/teams", label: "Clubs" }}
        title={team.name}
        description={
          <>
            Build this club&rsquo;s squad for the current season. Searching the pool is
            the only way to add someone, so the same player can never be created twice.
          </>
        }
      />

      <SquadImport teamId={team.id} teamName={team.name} />

      <SquadBuilder teamId={team.id} players={players ?? []} />
    </div>
  );
}
