"use client";

import {
  FilterBar,
  FilterSelect,
  SearchInput,
  type FilterOption,
} from "@/components/ui/filters";

/**
 * Which leaderboard, and whose.
 *
 * The controls are the shared ones and read the URL themselves, so this no
 * longer needs a `basePath` — a filter on `/seasons/season-08/stats` stays on
 * that path instead of being told where it lives. That was the bug waiting to
 * happen here: one wrong `basePath` and the archive filters navigate to the
 * live season.
 */
export function StatsFilters({
  competitions,
  teams,
}: {
  competitions: FilterOption[];
  teams: FilterOption[];
}) {
  return (
    <FilterBar params={["q", "competition", "team", "metric"]} search={<SearchInput placeholder="Search players" />}>
      <FilterSelect
        param="competition"
        allLabel="All competitions"
        label="Competition"
        options={competitions}
        className="sm:w-60"
      />

      <FilterSelect
        param="team"
        allLabel="All clubs"
        label="Club"
        options={teams}
        className="sm:w-52"
      />

      <FilterSelect
        param="metric"
        // Never absent: "goals" is the leaderboard people mean by default.
        allLabel="Goals"
        label="Leaderboard"
        options={[
          { value: "assists", label: "Assists" },
          { value: "involvement", label: "Goal involvement" },
        ]}
        className="sm:w-52"
      />
    </FilterBar>
  );
}
