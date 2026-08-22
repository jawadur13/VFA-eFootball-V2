import Link from "next/link";
import { getCurrentSeason } from "@/server/public/seasons";
import { listCompetitions } from "@/server/public/competitions";
import { getCompetitionTables } from "@/server/public/standings";
import { StandingsTable } from "@/components/public/standings-table";
import { CompetitionBadge } from "@/components/public/competition-badge";
import { EmptyState } from "@/components/public/empty-state";

export const metadata = { title: "Standings — VFA" };

export default async function StandingsPage() {
  const season = await getCurrentSeason();
  if (!season) {
    return <EmptyState>No season is running yet.</EmptyState>;
  }

  const competitions = await listCompetitions(season.id);
  const blocks = [];

  for (const competition of competitions) {
    if (competition.format === "knockout") continue;
    const tables = await getCompetitionTables(competition.id);
    const withRows = tables.filter((t) => t.rows.length > 0);
    if (withRows.length > 0) blocks.push({ competition, tables: withRows });
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-3xl font-bold text-fg">Standings</h1>
        <p className="text-fg-muted">
          League and group tables — {season.name}.
        </p>
      </div>

      {blocks.length === 0 ? (
        <EmptyState>
          No standings yet. Tables appear once results are entered.
        </EmptyState>
      ) : (
        blocks.map(({ competition, tables }) => (
          <section key={competition.id} className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <CompetitionBadge code={competition.code} slug={competition.slug} />
              <Link
                href={`/competitions/${competition.slug}`}
                className="font-display text-xl font-bold text-fg hover:underline"
              >
                {competition.name}
              </Link>
            </div>
            {tables.map((table) => (
              <div key={table.label} className="flex flex-col gap-2">
                {tables.length > 1 ? (
                  <h3 className="font-display text-sm font-bold text-fg-body">
                    {table.label}
                  </h3>
                ) : null}
                <StandingsTable rows={table.rows} />
              </div>
            ))}
          </section>
        ))
      )}
    </div>
  );
}
