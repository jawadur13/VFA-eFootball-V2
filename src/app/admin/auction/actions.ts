"use server";

import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { expire } from "@/server/admin/expire";
import { guarded, ok, fail, type ActionResult } from "@/server/admin/shared";

export type AuctionRpc =
  | "auction_create" | "auction_set_clubs" | "auction_set_order" | "auction_keep" | "auction_unkeep"
  | "auction_withdraw" | "auction_settings" | "auction_start" | "auction_pause" | "auction_resume"
  | "auction_pick" | "auction_requeue" | "auction_undo_last" | "auction_undo_sales" | "auction_finish" | "auction_reopen"
  | "auction_place_bid"
  | "auction_category_add" | "auction_category_rename" | "auction_category_delete"
  | "auction_category_reorder" | "auction_set_category" | "auction_order_by_category";

const ALLOWED: ReadonlySet<string> = new Set<AuctionRpc>([
  "auction_create", "auction_set_clubs", "auction_set_order", "auction_keep", "auction_unkeep",
  "auction_withdraw", "auction_settings", "auction_start", "auction_pause", "auction_resume",
  "auction_pick", "auction_requeue", "auction_undo_last", "auction_undo_sales", "auction_finish", "auction_reopen",
  "auction_place_bid",
  "auction_category_add", "auction_category_rename", "auction_category_delete",
  "auction_category_reorder", "auction_set_category", "auction_order_by_category",
]);

/** P0001 is a sentence the function wrote on purpose; anything else is Postgres talking. */
const message = (e: { code?: string; message: string }) =>
  e.code === "P0001" ? e.message : "That did not work. Nothing was changed.";

/**
 * One gate for every admin auction RPC: capability, call, audit row.
 *
 * Not `auction_confirm`: it writes players and squads, which public pages
 * cache for a day, so it goes through review-actions.ts, which expires them.
 */
export async function auctionAction(
  name: AuctionRpc,
  args: Record<string, unknown>,
): Promise<ActionResult> {
  if (!ALLOWED.has(name)) return fail("Unknown action.");
  return guarded(async () => {
    const actor = await requireCapability("auction.run");
    const supabase = await authedClient();
    const { data, error } = await supabase.rpc(name as never, args as never);
    if (error) return fail(message(error));
    const entityId =
      name === "auction_create" && typeof data === "string"
        ? data
        : String(args.p_auction ?? args.p_lot ?? args.p_category ?? args.p_season ?? "");
    await writeAudit(actor, {
      action: name.replace("auction_", "auction."),
      entity: "auctions",
      entityId,
      after: args,
    });
    // The recap (/auction/recap) follows an undo, a re-queue or a finish; a bid alone does not.
    if (name !== "auction_place_bid") expire("auction_lots");
    return ok;
  });
}
