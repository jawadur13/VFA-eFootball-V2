"use client";

import { useId } from "react";
import { useFilterParams } from "@/components/ui/filters";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * "Between these two dates", as two plain date fields.
 *
 * Dates rather than a relative picker ("last 7 days") because the question
 * being asked here is usually about a specific day — the one a score changed,
 * or the one someone says they did not touch anything.
 *
 * Both ends are inclusive whole days; the server widens `to` to the end of
 * that day, so "to 3 March" includes 3 March.
 *
 * It sits in a FilterBar, so it reads and writes through `useFilterParams`:
 * the URL inline, the sheet's draft inside the filter sheet (where Apply turns
 * it into a navigation). Ids come from `useId`, because while the sheet is
 * open there are two of these on the page.
 */
export function DateRange() {
  const { params, setParams } = useFilterParams();
  const id = useId();
  const fromId = `${id}-from`;
  const toId = `${id}-to`;

  // Empty clears the key. setParams also drops the page: narrowing while on
  // page 3 of the old list lands past the end of the new one.
  function set(key: "from" | "to", value: string) {
    setParams({ [key]: value || null });
  }

  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="flex flex-col gap-1">
        <Label htmlFor={fromId} className="text-small text-fg-subtle">
          From
        </Label>
        <Input
          id={fromId}
          type="date"
          value={params.get("from") ?? ""}
          onChange={(event) => set("from", event.target.value)}
          className="w-full sm:w-40"
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={toId} className="text-small text-fg-subtle">
          To
        </Label>
        <Input
          id={toId}
          type="date"
          value={params.get("to") ?? ""}
          onChange={(event) => set("to", event.target.value)}
          className="w-full sm:w-40"
        />
      </div>
    </div>
  );
}
