import Link from "next/link";
import { notFound } from "next/navigation";
import { can, requireAdmin } from "@/server/auth";
import { authedClient } from "@/server/db";
import { getFriendlyData } from "@/server/public/friendlies";
import { PageHeader } from "@/components/ui/page-header";
import { Surface } from "@/components/ui/surface";
import { FriendlyBadge } from "@/components/public/friendly-card";
import { toLeagueLocalInput } from "@/lib/league-time";
import { FriendlyDetailsForm } from "./details-form";
import { FriendlyResultForm, type SquadPlayer } from "./result-form";

export const metadata = { title: "Friendly" };

const POSITION_ORDER: Record<string, number> = { GK: 0, DF: 1, MF: 2, FW: 3 };

/** One friendly: its clubs and date, and the result with the scorers from each squad. */
export default async function AdminFriendlyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requireAdmin();
  const data = await getFriendlyData();
  const f = data.friendlies.find((x) => x.id === id);
  if (!f) notFound();

  const supabase = await authedClient();
  const credited = data.stats.filter((s) => s.friendlyId === id);
  const [teams, squads] = await Promise.all([
    supabase.from("teams").select("id, name").eq("status", "active").order("name"),
    supabase.from("players").select("id, name, position, team_id").in("team_id", [f.home.teamId, f.away.teamId]).eq("status", "active"),
  ]);
  const squadOf = (teamId: string): SquadPlayer[] => {
    const current = (squads.data ?? []).filter((p) => p.team_id === teamId).map((p) => ({ id: p.id, name: p.name, position: p.position }));
    // A player credited earlier who has since left still shows, so the numbers stay editable.
    const earlier = credited
      .filter((s) => s.teamId === teamId && !current.some((p) => p.id === s.playerId))
      .map((s) => ({ id: s.playerId, name: `${s.playerName} (left)`, position: "" }));
    return [...current, ...earlier].sort(
      (a, b) => (POSITION_ORDER[a.position] ?? 9) - (POSITION_ORDER[b.position] ?? 9) || a.name.localeCompare(b.name),
    );
  };
  const lines = Object.fromEntries(credited.map((s) => [s.playerId, { goals: s.goals, assists: s.assists }]));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={{ href: "/admin/friendlies", label: "Friendlies" }}
        title={`${f.home.name} vs ${f.away.name}`}
        meta={<FriendlyBadge />}
        description={`${f.seasonName}. Friendlies count on club, player and manager pages, never in a competition.`}
        action={<Link href={`/friendlies/${f.id}`} className="text-body text-accent-blue hover:underline">Public page →</Link>}
      />
      {can(actor, "results.enter") ? (
        <Surface className="flex flex-col gap-4">
          <h2 className="text-subtitle font-display text-fg">Result</h2>
          <FriendlyResultForm
            id={f.id}
            initial={{ status: f.status, homeScore: f.homeScore, awayScore: f.awayScore, motm: f.motm?.id ?? null }}
            home={{ teamId: f.home.teamId, name: f.home.name, players: squadOf(f.home.teamId) }}
            away={{ teamId: f.away.teamId, name: f.away.name, players: squadOf(f.away.teamId) }}
            lines={lines}
          />
        </Surface>
      ) : null}
      {can(actor, "fixtures.manage") ? (
        <Surface className="flex flex-col gap-4">
          <h2 className="text-subtitle font-display text-fg">Details</h2>
          <FriendlyDetailsForm
            id={f.id}
            homeId={f.home.teamId}
            awayId={f.away.teamId}
            kickoff={f.kickoffAt ? toLeagueLocalInput(f.kickoffAt) : ""}
            note={f.note ?? ""}
            clubs={(teams.data ?? []).map((t) => ({ id: t.id, name: t.name }))}
            canDelete
          />
        </Surface>
      ) : null}
    </div>
  );
}
