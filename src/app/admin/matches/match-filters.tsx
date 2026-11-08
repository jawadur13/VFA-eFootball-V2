"use client";

import {
  FilterBar,
  FilterSelect,
  SearchInput,
  type FilterOption,
} from "@/components/ui/filters";

/**
 * Club · competition · status · Gameweek.
 *
 * All of it in the URL, so "the three VPL matches still missing a result" is
 * a link you can send someone rather than four clicks you have to describe.
 *
 * The controls themselves are the shared ones now — this file only says which
 * filters this list has, and the reset button comes with the bar.
 */
export function MatchFilters({
  competitions,
  gameweeks,
}: {
  competitions: FilterOption[];
  gameweeks: FilterOption[];
}) {
  return (
    <FilterBar params={["q", "competition", "status", "gameweek"]} search={<SearchInput placeholder="Search by club" />}>
      <FilterSelect
        param="competition"
        allLabel="All competitions"
        label="Competition"
        options={competitions}
        className="sm:w-60"
      />

      <FilterSelect
        param="status"
        allLabel="Any status"
        label="Status"
        options={[
          { value: "scheduled", label: "Scheduled" },
          { value: "played", label: "Played" },
          { value: "live", label: "Live" },
          { value: "postponed", label: "Postponed" },
          { value: "bye", label: "BYE" },
        ]}
        className="sm:w-44"
      />

      <FilterSelect
        param="gameweek"
        allLabel="Any Gameweek"
        label="Gameweek"
        // "Not assigned" is a real answer here, not the absence of one: a
        // fixture with no Gameweek is invisible on the public site, so it is
        // the list an admin most often wants.
        options={[{ value: "none", label: "Not assigned" }, ...gameweeks]}
        className="sm:w-56"
      />
    </FilterBar>
  );
}
