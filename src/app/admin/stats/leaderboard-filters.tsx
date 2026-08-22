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

export function LeaderboardFilters({
  competitions,
  metric,
  competition,
}: {
  competitions: Option[];
  metric: string;
  competition: string;
}) {
  const router = useRouter();
  const params = useSearchParams();

  function setParam(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value === "all" || !value) next.delete(key);
    else next.set(key, value);
    router.push(`/admin/stats?${next.toString()}`);
  }

  return (
    <div className="flex flex-wrap gap-3">
      <div className="w-full sm:w-56">
        <Select
          value={competition}
          onValueChange={(v) => setParam("competition", v)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All competitions (combined)</SelectItem>
            {competitions.map((c) => (
              <SelectItem key={c.value} value={c.value}>
                {c.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="w-full sm:w-48">
        <Select value={metric} onValueChange={(v) => setParam("metric", v)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="goals">Top scorers</SelectItem>
            <SelectItem value="assists">Top assisters</SelectItem>
            <SelectItem value="involvement">Goal involvement</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
