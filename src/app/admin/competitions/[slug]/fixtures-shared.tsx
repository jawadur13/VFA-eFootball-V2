"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/server/admin/shared";

export type Team = { id: string; name: string };
export type RoundOption = { id: string; number: number; label: string | null };
export type StageOption = {
  id: string;
  name: string;
  type: string;
  rounds: RoundOption[];
};
export type GameweekOption = { id: string; label: string };
export type MatchRow = {
  id: string;
  stage_id: string;
  stage_name: string;
  round_id: string | null;
  round_label: string | null;
  gameweek_id: string | null;
  home_name: string | null;
  away_name: string | null;
  home_score: number | null;
  away_score: number | null;
  status: string;
  bracket_slot: string | null;
  /** True on a tie — the pairing, whose score is the aggregate of its legs. */
  is_two_legged: boolean;
  /** 1 or 2 when this row is a leg of one (0025). */
  leg: number | null;
  /** A level tie that a supermatch decided. */
  decided_by_supermatch: boolean;
  /** This row is that supermatch — otherwise nothing here would say so. */
  is_supermatch: boolean;
};

export const initial: ActionResult = { error: null };
// Placeholder shown for undecided knockout slots — the one shared word (src/lib/labels).
export { TBD } from "@/lib/labels";

export function useToastAction(
  fn: (p: ActionResult, f: FormData) => Promise<ActionResult>,
) {
  const [state, action, pending] = useActionState(fn, initial);
  const wasPending = useRef(false);
  useEffect(() => {
    if (wasPending.current && !pending && state.error) toast.error(state.error);
    wasPending.current = pending;
  }, [pending, state]);
  return [action, pending] as const;
}
