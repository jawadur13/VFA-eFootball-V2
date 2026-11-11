import Link from "next/link";
import { listCompetitions } from "@/server/public/competitions";
import { getCompetitionTables } from "@/server/public/standings";
import { StandingsTable } from "@/components/public/standings-table";
import { StandingsPanel } from "@/components/public/season/standings-panel";
import { tableHighlights, tablesGridClass } from "@/components/public/standings-table.logic";
import { cn } from "@/lib/utils";
import { CompetitionBadge } from "@/components/public/competition-badge";
import { EmptyState } from "@/components/public/empty-state";
import { FilterBar, FilterSelect, SearchInput } from "@/components/ui/filters";
import { matchesText } from "@/lib/filter";
import { JumpToMyClub } from "@/components/public/my-club";
import { MY_CLUB_SLOT } from "@/lib/my-club";
import { SearchNoMatches } from "@/components/ui/no-matches";

/**
 * Standings for one season.
 *
 * `basePath` is empty for the live season and `/seasons/<slug>` for an archived
 * one, so the same view serves both and links stay inside whichever it is (D15).
 */
export async function StandingsView({
  seasonId,
  basePath,
  params = {},
}: {
  seasonId: string;
  basePath: string;
  /** `?q=` narrows to a club's tables, `?competition=` to one competition. */
  params?: { q?: string; competition?: string };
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
      <EmptyState>No standings yet. Tables appear once results are entered.</EmptyState>
    );
  }

  /*
    A search narrows which tables are shown, never which rows.

    Four competitions stacked is a long scroll on a phone, and the question
    behind the scroll is almost always "where are we". Dropping the rows that
    do not match would answer it with a table of one club, which is not a
    position at all — so the tables a club appears in are kept whole and the
    club is picked out inside them.
  */
  const q = (params.q ?? "").trim();
  const highlight = new Set<string>();

  const shown = blocks
    .filter(
      (block) => !params.competition || block.competition.code === params.competition,
    )
    .map((block) => {
      if (!q) return block;
      const tables = block.tables.filter((table) => {
        const hits = table.rows.filter((row) => matchesText([row.teamName], q));
        for (const row of hits) highlight.add(row.teamId);
        return hits.length > 0;
      });
      return { ...block, tables };
    })
    .filter((block) => block.tables.length > 0);

  return (
    <>
      <FilterBar params={["q", "competition"]} search={<SearchInput placeholder="Search by club" />}>
        <FilterSelect
          param="competition"
          allLabel="All competitions"
          label="Competition"
          options={blocks.map((block) => ({
            value: block.competition.code,
            label: block.competition.name,
          }))}
        />
      </FilterBar>

      {shown.length === 0 && q && blocks.length > 0 ? (
        <SearchNoMatches query={q} noun="clubs" filtered={Boolean(params.competition)} />
      ) : shown.length === 0 ? (
        <EmptyState>No table matches those filters.</EmptyState>
      ) : null}

      {q && shown.length > 0 ? (
        <p className="text-small text-fg-subtle">
          Tables that club appears in — the rest of each table is kept, because a position
          needs the clubs around it.
        </p>
      ) : null}

      {shown.map(({ competition, tables }) => (
        <section key={competition.id} id={`standings-${competition.slug}`} className="flex flex-col gap-3">
          {/* Always as tall as the "Jump to my club" button, so it arriving moves nothing. */}
          <div className={cn("flex items-center gap-2", MY_CLUB_SLOT)}>
            <CompetitionBadge code={competition.code} slug={competition.slug} />
            <h2 className="min-w-0 text-subtitle font-display text-fg">
              <Link
                href={`${basePath}/competitions/${competition.slug}`}
                className="hover:underline"
              >
                {competition.name}
              </Link>
            </h2>
            <JumpToMyClub
              className="ml-auto"
              scopeId={`standings-${competition.slug}`}
              clubs={tables.flatMap((table) => table.rows.map((row) => row.teamId))}
            />
          </div>
          {/* One league table gets a side panel from 1024px; several (groups) go two-up from 1920px. */}
          <div
            className={cn(
              "grid items-start gap-4",
              tablesGridClass(tables.length),
              tables.length === 1 && tableHighlights(tables[0].rows) && "lg:grid-cols-[minmax(0,1fr)_16rem]",
            )}
          >
            {tables.map((table) => (
              <div key={table.label} className="flex min-w-0 flex-col gap-2">
                {tables.length > 1 ? (
                  <h3 className="font-display text-body font-bold text-fg-body">
                    {table.label}
                  </h3>
                ) : null}
                <StandingsTable
                  rows={table.rows}
                  adjustments={table.adjustments}
                  highlight={highlight}
                  caption={`${competition.name} standings${tables.length > 1 ? `, ${table.label}` : ""}`}
                />
              </div>
            ))}
            {tables.length === 1 ? <StandingsPanel rows={tables[0].rows} /> : null}
          </div>
        </section>
      ))}
    </>
  );
}
