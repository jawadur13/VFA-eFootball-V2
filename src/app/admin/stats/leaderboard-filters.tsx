"use client";

import {
  FilterBar,
  FilterSelect,
  SearchInput,
  type FilterOption,
} from "@/components/ui/filters";

/**
 * Which leaderboard, and who is on it.
 *
 * The controls are the shared ones, so this file only says which filters this
 * page has — and the reset button comes with the bar rather than being
 * reinvented per page.
 */
export function LeaderboardFilters({ competitions }: { competitions: FilterOption[] }) {
  return (
    <FilterBar params={["q", "competition", "metric"]} search={<SearchInput placeholder="Search players" />}>
      <FilterSelect
        param="competition"
        allLabel="All competitions"
        label="Competition"
        options={competitions}
        className="sm:w-60"
      />

      <FilterSelect
        param="metric"
        // The metric is never absent — "goals" is the leaderboard people mean.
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
