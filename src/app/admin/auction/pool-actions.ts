"use server";

import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { guarded, ok, fail, type ActionResult } from "@/server/admin/shared";
import type { Position } from "@/lib/squad-list";

export type PoolDecision =
  | { action: "assign"; playerId: string; position: Position }
  | { action: "create"; name: string; position: Position }
  | { action: "skip" };

/**
 * Add the previewed players to the pool, in the pasted order. Each one carries
 * the club they played for last season, for the bidders' reference.
 */
export async function applyPool(
  auctionId: string,
  decisions: PoolDecision[],
): Promise<ActionResult & { added?: number }> {
  return guarded(async () => {
    const actor = await requireCapability("auction.run");
    await requireCapability("players.manage");
    const supabase = await authedClient();

    const rows: { player_id: string; position: Position }[] = [];
    for (const d of decisions) {
      if (d.action === "skip") continue;
      if (d.action === "create") {
        const { data, error } = await supabase
          .from("players")
          .insert({ name: d.name, position: d.position })
          .select("id")
          .single();
        if (error || !data) return fail(`Could not create ${d.name}.`);
        rows.push({ player_id: data.id, position: d.position });
      } else rows.push({ player_id: d.playerId, position: d.position });
    }
    if (rows.length === 0) return fail("Nothing to add.");

    const { data: auction } = await supabase
      .from("auctions")
      .select("season_id, seasons(number)")
      .eq("id", auctionId)
      .single();
    const prevNumber = ((auction?.seasons as { number: number } | null)?.number ?? 0) - 1;
    const { data: prev } = await supabase
      .from("seasons")
      .select("id")
      .eq("number", prevNumber)
      .maybeSingle();
    const prevClub = new Map<string, string>();
    if (prev) {
      const { data: spells } = await supabase
        .from("roster_memberships")
        .select("player_id, joined_on, teams(name)")
        .eq("season_id", prev.id)
        .in("player_id", rows.map((r) => r.player_id))
        .order("joined_on", { ascending: true });
      for (const s of spells ?? [])
        prevClub.set(s.player_id, (s.teams as { name: string } | null)?.name ?? "");
    }

    const payload = rows.map((r) => ({ ...r, prev_club_name: prevClub.get(r.player_id) ?? null }));
    const { data: added, error } = await supabase.rpc("auction_add_lots", {
      p_auction: auctionId,
      p_rows: payload,
    });
    if (error)
      return fail(
        error.code === "P0001"
          ? error.message
          : "Some players are already in the pool. Nothing was added.",
      );
    await writeAudit(actor, {
      action: "auction.pool",
      entity: "auctions",
      entityId: auctionId,
      after: { added },
    });
    return { ...ok, added: added as number };
  });
}
