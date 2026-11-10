"use client";
import { useEffect, useState } from "react";
import { browserClient } from "@/lib/supabase-browser";

export type PrevStats = Map<string, { goals: number; assists: number }>;

/** Last season's goals and assists per player (the season numbered one below the auction's). */
async function loadPrevStats(auctionSeasonId: string): Promise<PrevStats> {
  const sb = browserClient();
  const cur = await sb.from("seasons").select("number").eq("id", auctionSeasonId).single();
  if (cur.error || !cur.data) throw new Error("season");
  const prev = await sb.from("seasons").select("id").eq("number", cur.data.number - 1).maybeSingle();
  if (prev.error) throw new Error("prev season");
  const out: PrevStats = new Map();
  if (!prev.data) return out;
  for (let i = 0; ; i += 1000) {
    const { data, error } = await sb.from("player_season_stats").select("player_id, goals, assists")
      .eq("season_id", prev.data.id).order("player_id").range(i, i + 999);
    if (error) throw new Error("stats");
    for (const r of data ?? []) {
      if (r.player_id) out.set(r.player_id, { goals: r.goals ?? 0, assists: r.assists ?? 0 });
    }
    if ((data ?? []).length < 1000) break;
  }
  return out;
}

/** null while loading or on error; the view hides the stats then. */
export function usePrevSeasonStats(auctionSeasonId: string): PrevStats | null {
  const [state, setState] = useState<{ key: string; stats: PrevStats } | null>(null);
  useEffect(() => {
    let live = true;
    loadPrevStats(auctionSeasonId)
      .then((stats) => { if (live) setState({ key: auctionSeasonId, stats }); })
      .catch(() => { if (live) setState(null); });
    return () => { live = false; };
  }, [auctionSeasonId]);
  return state && state.key === auctionSeasonId ? state.stats : null;
}
