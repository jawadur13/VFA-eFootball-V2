"use client";

import { ChipGroup } from "@/components/ui/toggle-chip";
import { useFilterParams } from "@/components/ui/filters";
import { Tr, useTr } from "@/components/public/tr";
import { POSITIONS } from "@/lib/squad-order";

/**
 * GK / DF / MF / FW as chips over the player list. The list is paged and
 * ordered by club, not grouped by position, so there are no position sections
 * to jump to: these filter instead, one tap, writing `?position=` through the
 * shared param writer (which also goes back to page 1). They replace the old
 * Position select; the FilterBar still owns the param, so "Filters (n)" counts
 * it and Clear clears it.
 */
export function PositionChips({ current }: { current: string | null }) {
  const { setParams } = useFilterParams();
  const t = useTr();
  const value = current && (POSITIONS as readonly string[]).includes(current) ? current : null;
  return (
    <ChipGroup
      scroll
      label={t("Position")}
      allLabel={<Tr en="All positions" />}
      options={POSITIONS.map((p) => ({ value: p, label: p }))}
      value={value}
      onChange={(next) => setParams({ position: next })}
    />
  );
}
