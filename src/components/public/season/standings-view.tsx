import Link from "next/link";
import { listCompetitions } from "@/server/public/competitions";
import { getCompetitionTables } from "@/server/public/standings";
import { StandingsTable } from "@/components/public/standings-table";
import { CompetitionBadge } from "@/components/public/competition-badge";
import { EmptyState } from "@/components/public/empty-state";

/**
 * Standings for one season.
 *
 * `basePath` is empty for the live season and `/seasons/<slug>` for an archived
 * one, so the same view serves both and links stay inside whichever it is (D15).
 */
export async function StandingsView({
  seasonId,
  basePath,
}: {
  seasonId: string;
  basePath: string;
}) {
  const competitions = await listCompetitions(seasonId);
  const blocks = [];

  for (const competition of competitions) {
    if (competition.format === "knockout") continue;
    const tables = await getCompetitionTables(competition.id);
    const withRows = tables.filter((t) => t.rows.length > 0);
    if (withRows.length > 0) blocks.push({ competition, tables: withRows });
  }

  if (blocks.length === 0) {
    return (
      <EmptyState>
        No standings yet. Tables appear once results are entered.
      </EmptyState>
    );
  }

  return (
    <>
      {blocks.map(({ competition, tables }) => (
        <section key={competition.id} className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <CompetitionBadge code={competition.code} slug={competition.slug} />
            <Link
              href={`${basePath}/competitions/${competition.slug}`}
              className="font-display text-xl font-bold text-fg hover:underline"
            >
              {competition.name}
            </Link>
          </div>
          {tables.map((table) => (
            <div key={table.label} className="flex flex-col gap-2">
              {tables.length > 1 ? (
                <h3 className="font-display text-body font-bold text-fg-body">
                  {table.label}
                </h3>
              ) : null}
              <StandingsTable rows={table.rows} adjustments={table.adjustments} />
            </div>
          ))}
        </section>
      ))}
    </>
  );
}
