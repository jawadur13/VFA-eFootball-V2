"use server";

import { invalidate } from "@/server/admin/invalidate";
import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { guarded, ok, fail, type ActionResult } from "@/server/admin/shared";

/** P0001 is a sentence the function wrote on purpose; anything else is Postgres talking. */
const message = (e: { code?: string; message: string }) =>
  e.code === "P0001" ? e.message : "That did not work. Nothing was changed.";

export type ConfirmResult = ActionResult & { playersWritten?: number; spellsOpened?: number; playersReleased?: number };

/** Finished → paused: back to the live desk. */
export async function reopenAuction(auctionId: string): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("auction.run");
    const supabase = await authedClient();
    const { error } = await supabase.rpc("auction_reopen", { p_auction: auctionId });
    if (error) return fail(message(error));
    await writeAudit(actor, {
      action: "auction.reopen",
      entity: "auctions",
      entityId: auctionId,
      before: { status: "finished" },
      after: { status: "paused" },
    });
    invalidate(["auction_lots"], ["/admin/auction"]);
    return ok;
  });
}

/** Finished → confirmed: sold and kept players join their clubs for the season. */
export async function confirmAuction(auctionId: string, phrase: string): Promise<ConfirmResult> {
  let result: ConfirmResult = ok;
  const outcome = await guarded(async () => {
    const actor = await requireCapability("auction.run");
    const supabase = await authedClient();
    const { data: season } = await supabase
      .from("auctions")
      .select("seasons(name)")
      .eq("id", auctionId)
      .maybeSingle();
    const seasonName = (season?.seasons as { name: string } | null)?.name ?? null;
    const { data, error } = await supabase.rpc("auction_confirm", {
      p_auction: auctionId,
      p_phrase: phrase,
    });
    if (error) return fail(message(error));
    const counts = (data && typeof data === "object" && !Array.isArray(data) ? data : {}) as Record<
      string,
      unknown
    >;
    result = {
      error: null,
      playersWritten: Number(counts.players_written ?? 0),
      spellsOpened: Number(counts.spells_opened ?? 0),
      playersReleased: Number(counts.players_released ?? 0),
    };
    await writeAudit(actor, {
      action: "auction.confirm",
      entity: "auctions",
      entityId: auctionId,
      before: { status: "finished" },
      after: { ...counts, status: "confirmed", season: seasonName },
    });
    invalidate(
      ["roster_memberships", "players", "teams", "auction_lots"],
      ["/admin/auction", "/admin/players", "/admin/teams", ["/", "layout"]],
    );
    return ok;
  });
  return outcome.error ? outcome : result;
}
