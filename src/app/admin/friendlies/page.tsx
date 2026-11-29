import Link from "next/link";
import { Handshake } from "lucide-react";
import { can, requireAdmin } from "@/server/auth";
import { authedClient } from "@/server/db";
import { listSeasons } from "@/server/public/seasons";
import { getFriendlyData } from "@/server/public/friendlies";
import { PageHeader } from "@/components/ui/page-header";
import { Surface } from "@/components/ui/surface";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/public/empty-state";
import { formatLeague } from "@/lib/league-time";
import { isPlayed, splitFriendlies, type Friendly } from "@/lib/friendlies";
import { NewFriendlyForm } from "./new-friendly-form";
import { defaultSeasonId } from "./season";

export const metadata = { title: "Friendlies" };

function Row({ f }: { f: Friendly }) {
  return (
    <li>
      <Link
        href={`/admin/friendlies/${f.id}`}
        className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border px-4 py-3 first:border-t-0 hover:bg-bg-hover focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
      >
        <span className="min-w-0 font-medium text-fg">
          {f.home.name} <span className="text-fg-subtle">{isPlayed(f) ? `${f.homeScore}–${f.awayScore}` : "vs"}</span> {f.away.name}
        </span>
        <span className="flex items-center gap-2 text-small text-fg-muted">
          {f.kickoffAt ? formatLeague(f.kickoffAt, "datetime") : "No date"} · {f.seasonName}
          <Badge variant={isPlayed(f) ? "default" : f.status === "postponed" ? "warning" : "secondary"}>
            {isPlayed(f) ? "Played" : f.status === "postponed" ? "Postponed" : "Scheduled"}
          </Badge>
        </span>
      </Link>
    </li>
  );
}

/** Friendlies: add one, then open it to enter the result. They never count in a competition. */
export default async function AdminFriendliesPage() {
  const actor = await requireAdmin();
  const supabase = await authedClient();
  const [data, seasons, teams] = await Promise.all([
    getFriendlyData(),
    listSeasons(),
    supabase.from("teams").select("id, name").eq("status", "active").order("name"),
  ]);
  const { upcoming, results } = splitFriendlies(data.friendlies);
  const clubs = (teams.data ?? []).map((t) => ({ id: t.id, name: t.name }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Friendlies"
        description="Matches between VFA clubs outside the competitions. They count on club, player and manager pages (with a filter), never in a table, a competition leaderboard or the records."
      />
      {can(actor, "fixtures.manage") ? (
        <Surface className="flex flex-col gap-4">
          <h2 className="text-subtitle font-display text-fg">Add a friendly</h2>
          <NewFriendlyForm
            seasons={seasons.map((s) => ({ id: s.id, name: s.name }))}
            defaultSeason={defaultSeasonId(seasons)}
            clubs={clubs}
          />
        </Surface>
      ) : null}

      {data.friendlies.length === 0 ? (
        <EmptyState icon={Handshake} title="No friendlies yet">Add the first one above.</EmptyState>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <section className="flex flex-col gap-2">
            <h2 className="text-subtitle font-display text-fg">To play ({upcoming.length})</h2>
            {upcoming.length ? <Surface pad="none"><ul>{upcoming.map((f) => <Row key={f.id} f={f} />)}</ul></Surface> : <p className="text-body text-fg-muted">Nothing to play.</p>}
          </section>
          <section className="flex flex-col gap-2">
            <h2 className="text-subtitle font-display text-fg">Played ({results.length})</h2>
            {results.length ? <Surface pad="none"><ul>{results.map((f) => <Row key={f.id} f={f} />)}</ul></Surface> : <p className="text-body text-fg-muted">No results yet.</p>}
          </section>
        </div>
      )}
    </div>
  );
}
