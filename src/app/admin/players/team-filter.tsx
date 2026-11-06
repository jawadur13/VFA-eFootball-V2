"use client";

import { useSearchParams } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { useNavigate } from "@/lib/use-navigate";

type TeamOption = { id: string; name: string };

export function TeamFilter({ teams }: { teams: TeamOption[] }) {
  const { navigate, pending } = useNavigate();
  const params = useSearchParams();
  const current = params.get("team") ?? "all";

  function onChange(value: string) {
    const next = new URLSearchParams(params);
    if (value === "all") next.delete("team");
    else next.set("team", value);
    navigate(`/admin/players?${next.toString()}`);
  }

  return (
    <Select value={current} onValueChange={onChange}>
      <SelectTrigger className="w-full sm:w-56">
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
