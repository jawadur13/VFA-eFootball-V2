import { requireAdmin, can } from "@/server/auth";
import { authedClient } from "@/server/db";
import { NoAccess } from "@/components/admin/no-access";
import { listSeasons } from "@/server/public/seasons";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ExportButton, ActivateButton, NewSeasonDialog } from "./season-controls";
import { CloseSeasonDialog, ReopenSeasonDialog } from "./close-controls";
import { buildSeasonCloseReport, closePhrase } from "@/server/admin/season-close";

export const metadata = { title: "Seasons — VFA Admin" };

export default async function AdminSeasonsPage() {
  const actor = await requireAdmin();
  if (!can(actor, "season.manage")) return <NoAccess capability="season.manage" />;

  const seasons = await listSeasons();
  const supabase = await authedClient();

  // Only the live season can be closed, so only that one is costed out.
  const closable = can(actor, "season.close")
    ? (seasons.find((s) => s.status === "active") ?? null)
    : null;
  const closeReport = closable ? await buildSeasonCloseReport(closable.id) : null;

  // A count per season, so it is obvious which one holds the real data.
  const counts = new Map<string, { matches: number; competitions: number }>();
  for (const season of seasons) {
    const { data: competitions } = await supabase
      .from("competitions")
      .select("id")
      .eq("season_id", season.id);
    const ids = (competitions ?? []).map((c) => c.id);
    const { count } = await supabase
      .from("matches")
      .select("id", { count: "exact", head: true })
      .in("competition_id", ids.length > 0 ? ids : ["00000000-0000-0000-0000-000000000000"]);
    counts.set(season.id, { matches: count ?? 0, competitions: ids.length });
  }

  const highest = seasons.reduce((max, s) => Math.max(max, s.number), 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-fg">Seasons</h1>
          <p className="max-w-2xl text-body text-fg-muted">
            Seasons are kept, not reset — old ones stay browsable in the archive.
            Clubs, players and managers carry across; only competition data belongs
            to a season.
          </p>
        </div>
        <NewSeasonDialog suggestedNumber={highest + 1} />
      </div>

      <div className="flex flex-col gap-4">
        {seasons.map((season) => {
          const stats = counts.get(season.id);
          return (
            <Card key={season.id}>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                <CardTitle className="flex flex-wrap items-center gap-2">
                  {season.name}
                  <Badge
                    variant={
                      season.status === "active"
                        ? "default"
                        : season.status === "completed"
                          ? "secondary"
                          : "outline"
                    }
                  >
                    {season.status}
                  </Badge>
                </CardTitle>
                <div className="flex flex-wrap items-center gap-2">
                  {season.status === "upcoming" ? (
                    <ActivateButton seasonId={season.id} />
                  ) : null}
                  {closable?.id === season.id && closeReport ? (
                    <CloseSeasonDialog
                      season={{
                        id: season.id,
                        number: season.number,
                        name: season.name,
                        slug: season.slug,
                      }}
                      report={closeReport}
                      phrase={closePhrase(season.number)}
                    />
                  ) : null}
                  {season.status === "completed" && actor.isOwner ? (
                    <ReopenSeasonDialog
                      season={{ id: season.id, name: season.name }}
                    />
                  ) : null}
                  <ExportButton seasonId={season.id} seasonSlug={season.slug} />
                </div>
              </CardHeader>
              <CardContent>
                <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div className="flex flex-col gap-1">
                    <dt className="text-small text-fg-muted">Competitions</dt>
                    <dd className="tnum font-display text-xl font-bold text-fg">
                      {stats?.competitions ?? 0}
                    </dd>
                  </div>
                  <div className="flex flex-col gap-1">
                    <dt className="text-small text-fg-muted">Matches</dt>
                    <dd className="tnum font-display text-xl font-bold text-fg">
                      {stats?.matches ?? 0}
                    </dd>
                  </div>
                  <div className="flex flex-col gap-1">
                    <dt className="text-small text-fg-muted">Started</dt>
                    <dd className="text-body text-fg-body">
                      {season.started_on ?? "—"}
                    </dd>
                  </div>
                  <div className="flex flex-col gap-1">
                    <dt className="text-small text-fg-muted">Ended</dt>
                    <dd className="text-body text-fg-body">{season.ended_on ?? "—"}</dd>
                  </div>
                </dl>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <p className="rounded-xl bg-bg-elev shadow-e1 p-4 text-body text-fg-muted">
        Closing a season writes its honours and squad snapshots, then locks it in
        the database — results, standings, brackets and Gameweeks stop accepting
        writes. Only the owner can reopen one.
      </p>
    </div>
  );
}
