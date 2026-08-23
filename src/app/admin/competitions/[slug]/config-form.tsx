"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import {
  updateCompetitionConfig,
} from "./actions";
import type { ActionResult } from "@/server/admin/shared";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Config = { away_goals?: boolean; two_legged_ko?: boolean };
type Competition = {
  id: string;
  slug: string;
  code: string;
  format: string;
  status: string;
  config: Config | null;
};

const FORMATS_BY_CODE: Record<string, { value: string; label: string }[]> = {
  VPL: [{ value: "round_robin", label: "Double round-robin" }],
  VCL: [
    { value: "swiss_ko", label: "Swiss + Knockout" },
    { value: "groups_ko", label: "Groups + Knockout" },
  ],
  VCC: [{ value: "knockout", label: "Knockout" }],
  VSS: [{ value: "knockout", label: "Knockout" }],
};
const STATUSES = [
  { value: "draft", label: "Draft" },
  { value: "active", label: "Active" },
  { value: "completed", label: "Completed" },
];

const initial: ActionResult = { error: null };

export function ConfigForm({ competition }: { competition: Competition }) {
  const FORMATS = FORMATS_BY_CODE[competition.code] ?? [];
  const [state, action, pending] = useActionState(
    updateCompetitionConfig,
    initial,
  );
  const wasPending = useRef(false);
  useEffect(() => {
    if (wasPending.current && !pending) {
      if (state.error) toast.error(state.error);
      else toast.success("Competition settings saved.");
    }
    wasPending.current = pending;
  }, [pending, state]);

  const cfg = competition.config ?? {};

  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="id" value={competition.id} />
      <input type="hidden" name="slug" value={competition.slug} />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="format">Format</Label>
          <Select name="format" defaultValue={competition.format}>
            <SelectTrigger id="format">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FORMATS.map((f) => (
                <SelectItem key={f.value} value={f.value}>
                  {f.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="status">Status</Label>
          <Select name="status" defaultValue={competition.status}>
            <SelectTrigger id="status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUSES.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-body font-medium text-fg">Knockout rules</legend>
        <label className="flex items-center gap-2 text-body text-fg-muted">
          <input
            type="checkbox"
            name="two_legged_ko"
            defaultChecked={cfg.two_legged_ko ?? false}
            className="size-4 accent-[var(--accent-blue)]"
          />
          Two-legged knockout ties (aggregate)
        </label>
        <label className="flex items-center gap-2 text-body text-fg-muted">
          <input
            type="checkbox"
            name="away_goals"
            defaultChecked={cfg.away_goals ?? false}
            className="size-4 accent-[var(--accent-blue)]"
          />
          Away-goals tie-breaker on level aggregate
        </label>
      </fieldset>

      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save settings"}
        </Button>
      </div>
    </form>
  );
}
