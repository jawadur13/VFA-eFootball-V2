"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useNavigate } from "@/lib/use-navigate";

/**
 * "Between these two dates", as two plain date fields.
 *
 * Dates rather than a relative picker ("last 7 days") because the question
 * being asked here is usually about a specific day — the one a score changed,
 * or the one someone says they did not touch anything.
 *
 * Both ends are inclusive whole days; the server widens `to` to the end of
 * that day, so "to 3 March" includes 3 March.
 */
export function DateRange() {
  const { navigate } = useNavigate();
  const pathname = usePathname();
  const params = useSearchParams();

  function set(key: "from" | "to", value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    // Narrowing while on page 3 of the old list lands past the end of the new.
    next.delete("page");
    const query = next.toString();
    navigate(query ? `${pathname}?${query}` : pathname, { replace: true, scroll: false });
  }

  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="flex flex-col gap-1">
        <Label htmlFor="audit-from" className="text-small text-fg-subtle">
          From
        </Label>
        <Input
          id="audit-from"
          type="date"
          value={params.get("from") ?? ""}
          onChange={(event) => set("from", event.target.value)}
          className="w-full sm:w-40"
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="audit-to" className="text-small text-fg-subtle">
          To
        </Label>
        <Input
          id="audit-to"
          type="date"
          value={params.get("to") ?? ""}
          onChange={(event) => set("to", event.target.value)}
          className="w-full sm:w-40"
        />
      </div>
    </div>
  );
}
