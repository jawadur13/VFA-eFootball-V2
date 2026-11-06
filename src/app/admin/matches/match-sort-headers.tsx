"use client";

import { TableHead, TableRow } from "@/components/ui/table";
import { SortHeader, useSortState } from "@/components/ui/filters";

/**
 * The heading row of `/admin/matches`, with four of its columns sortable.
 *
 * A client component because sorting is URL state and `SortHeader` reads it —
 * and it is the whole row rather than one wrapper per cell so that `aria-sort`
 * sits on the `th` it describes. Without that the arrow is decoration and a
 * screen reader is told nothing about how the table is ordered.
 *
 * Stage and Score are not sortable on purpose. Stage repeats the round the
 * default order already groups by, and sorting 190 matches by scoreline
 * answers no question anybody has.
 */
function Sortable({
  field,
  children,
  className,
  align,
}: {
  field: string;
  children: React.ReactNode;
  className?: string;
  align?: "left" | "center" | "right";
}) {
  return (
    <TableHead className={className} aria-sort={useSortState(field)}>
      <SortHeader field={field} align={align}>
        {children}
      </SortHeader>
    </TableHead>
  );
}

export function MatchSortHeaders() {
  return (
    <TableRow>
      <Sortable field="competition" className="w-16">
        Comp
      </Sortable>
      <Sortable field="match">Match</Sortable>
      <TableHead>Stage</TableHead>
      <Sortable field="gameweek" className="w-28">
        Gameweek
      </Sortable>
      <TableHead className="w-20 text-center">Score</TableHead>
      <Sortable field="status" className="w-24">
        Status
      </Sortable>
      <TableHead className="sticky right-0 w-32 bg-bg-elev text-right shadow-[-8px_0_8px_-8px_rgba(0,0,0,.4)]">
        <span className="sr-only">Actions</span>
      </TableHead>
    </TableRow>
  );
}
