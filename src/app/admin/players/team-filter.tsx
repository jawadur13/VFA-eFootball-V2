"use client";

import { useFilterParams } from "@/components/ui/filters";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";

type TeamOption = { id: string; name: string };

/**
 * Sits in a FilterBar, so it goes through `useFilterParams`: the URL inline,
 * the sheet's draft inside the filter sheet. "all" clears the param.
 */
export function TeamFilter({ teams }: { teams: TeamOption[] }) {
  const { params, setParams, pending } = useFilterParams();
  const current = params.get("team") ?? "all";

  return (
    <Select value={current} onValueChange={(value) => setParams({ team: value })}>
      <SelectTrigger aria-label="Team" className="w-full sm:w-56">
        <SelectValue placeholder="All teams" />
        {pending ? <Spinner className="ml-auto" /> : null}
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">All teams</SelectItem>
        {teams.map((t) => (
          <SelectItem key={t.id} value={t.id}>
            {t.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
