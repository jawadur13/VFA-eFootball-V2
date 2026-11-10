"use client";

import { ChipGroup } from "@/components/ui/toggle-chip";
import { useFilterParams } from "@/components/ui/filters";
import type { YearOption } from "@/lib/news-list";

/**
 * The year filter on /news: a single scrolling row of chips.
 *
 * Writes `?year=` through the shared param writer, which also drops `?page=`,
 * so changing the filter always lands on page 1.
 */
export function YearChips({ years, current }: { years: YearOption[]; current: string | null }) {
  const { setParams } = useFilterParams();
  return (
    <ChipGroup
      scroll
      label="Year"
      allLabel="All years"
      options={years.map((year) => ({ value: year.value, label: year.value, count: year.count }))}
      value={current}
      onChange={(value) => setParams({ year: value })}
    />
  );
}
