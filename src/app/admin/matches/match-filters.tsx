"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Option = { value: string; label: string };

/** Competition · status · Gameweek, kept in the URL so a filtered list is linkable. */
export function MatchFilters({
  competitions,
  gameweeks,
  competition,
  status,
  gameweek,
}: {
  competitions: Option[];
  gameweeks: Option[];
  competition: string;
  status: string;
  gameweek: string;
}) {
  const router = useRouter();
  const params = useSearchParams();

  function setParam(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value === "all") next.delete(key);
    else next.set(key, value);
    const query = next.toString();
    router.push(query ? `/admin/matches?${query}` : "/admin/matches");
  }

  return (
    <div className="flex flex-wrap gap-3">
      <div className="w-full sm:w-64">
        <Select value={competition} onValueChange={(v) => setParam("competition", v)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All competitions</SelectItem>
            {competitions.map((c) => (
              <SelectItem key={c.value} value={c.value}>
                {c.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="w-full sm:w-44">
        <Select value={status} onValueChange={(v) => setParam("status", v)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Any status</SelectItem>
            <SelectItem value="scheduled">Scheduled</SelectItem>
            <SelectItem value="played">Played</SelectItem>
            <SelectItem value="live">Live</SelectItem>
            <SelectItem value="postponed">Postponed</SelectItem>
            <SelectItem value="bye">BYE</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="w-full sm:w-56">
        <Select value={gameweek} onValueChange={(v) => setParam("gameweek", v)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Any Gameweek</SelectItem>
            <SelectItem value="none">Not assigned</SelectItem>
            {gameweeks.map((gw) => (
              <SelectItem key={gw.value} value={gw.value}>
                {gw.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
