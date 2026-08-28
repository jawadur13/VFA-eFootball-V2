"use client";

import { FilterBar, FilterSelect } from "@/components/ui/filters";

/**
 * One filter, because there is only one question this page gets asked.
 *
 * Not "search the awards" — there are nineteen Gameweeks and four
 * competitions, and nobody is hunting for one by name. What an admin wants at
 * the end of a Gameweek is the list of weeks that still need a pick, and
 * before that the page was nineteen identical cards with no way to tell which
 * of them were done.
 *
 * The default is deliberately everything. A work queue that hides finished
 * rows before you have asked it to is a page that has lost your data as far as
 * you can tell — the filter is one click away and says what it is doing.
 */
export function AwardFilters() {
  return (
    <FilterBar params={["state"]}>
      <FilterSelect
        param="state"
        allLabel="All Gameweeks"
        label="Which Gameweeks"
        options={[
          { value: "awaiting", label: "Still to pick" },
          { value: "chosen", label: "Already picked" },
        ]}
        className="sm:w-56"
      />
    </FilterBar>
  );
}
