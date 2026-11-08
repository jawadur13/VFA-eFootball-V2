"use server";

import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { guarded, ok, fail, type ActionResult } from "@/server/admin/shared";
import { invalidate } from "@/server/admin/invalidate";
import type { Position } from "@/lib/squad-list";

export type PoolDecision =
  | { action: "assign"; playerId: string; position: Position }
  | { action: "create"; name: string; position: Position }
  | { action: "skip" };

type Assign = Extract<PoolDecision, { action: "assign" }>;
type Create = Extract<PoolDecision, { action: "create" }>;

/** Mirrors players.search_key (0018): accents folded, lower case, only a-z0-9. */
const keyOf = (name: string) =>
  name.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const tidy = (name: string) => name.trim().replace(/\s+/g, " ");
const POSITIONS = new Set(["GK", "DF", "MF", "FW"]);
const list = (names: string[]) => names.slice(0, 8).join(", ") + (names.length > 8 ? "…" : "");
const READ_FAIL = "Could not read last season's squads — nothing was changed.";
const GENERIC = "That did not work. Nothing was changed.";

/**
 * Add the previewed players to the pool, in the pasted order. Everything is
 * checked before the first player is created, so a bad list writes nothing.
 * Each player carries the club they played for last season (D16).
 */
export async function applyPool(
  auctionId: string,
  decisions: PoolDecision[],
): Promise<ActionResult & { added?: number }> {
  return guarded(async () => {
    const actor = await requireCapability("auction.run");
    await requireCapability("players.manage");
    const supabase = await authedClient();

    const wanted = decisions.filter((d): d is Assign | Create => d.action !== "skip");
    if (wanted.length === 0) return fail("Nothing to add.");

    // --- validate everything first ---------------------------------------
    const noPosition = wanted.filter((d) => !POSITIONS.has(d.position));
    if (noPosition.length > 0)
      return fail(
        `Every player needs a position: ${list(noPosition.map((d) => (d.action === "create" ? d.name : "an existing player")))}.`,
      );

    const { data: auction, error: auctionError } = await supabase
      .from("auctions")
      .select("status, seasons(number)")
      .eq("id", auctionId)
      .maybeSingle();
    if (auctionError) return fail(GENERIC);
    if (!auction) return fail("Auction not found.");
    if (auction.status !== "setup")
      return fail(`Not possible while the auction is ${auction.status}.`);

    const assigns = wanted.filter((d): d is Assign => d.action === "assign");
    const creates = wanted.filter((d): d is Create => d.action === "create");

    const seenIds = new Set<string>();
    const dupIds = new Set<string>();
    for (const a of assigns) (seenIds.has(a.playerId) ? dupIds : seenIds).add(a.playerId);
    for (const id of dupIds) seenIds.add(id);

    const assignedPlayers = new Map<string, { name: string; status: string }>();
    const ids = [...seenIds];
    for (let i = 0; i < ids.length; i += 100) {
      const { data, error } = await supabase
        .from("players")
        .select("id, name, status")
        .in("id", ids.slice(i, i + 100));
      if (error) return fail(GENERIC);
      for (const p of data ?? []) assignedPlayers.set(p.id, { name: p.name, status: p.status });
    }
    const nameOf = (id: string) => assignedPlayers.get(id)?.name ?? "an unknown player";

    if (ids.some((id) => !assignedPlayers.has(id)))
      return fail("A player on the list no longer exists. Nothing was added.");
    if (dupIds.size > 0)
      return fail(`Listed twice: ${list([...dupIds].map(nameOf))}. Nothing was added.`);

    const retired = ids.filter((id) => assignedPlayers.get(id)?.status === "retired");
    if (retired.length > 0)
      return fail(`Retired, cannot join the pool: ${list(retired.map(nameOf))}. Nothing was added.`);

    const assignedKeys = new Set(ids.map((id) => keyOf(nameOf(id))));
    const seenKeys = new Set<string>();
    const clashes: string[] = [];
    for (const c of creates) {
      const key = keyOf(c.name);
      if (!key) return fail("A new player has no name. Nothing was added.");
      if (seenKeys.has(key) || assignedKeys.has(key)) clashes.push(tidy(c.name));
      seenKeys.add(key);
    }
    const createKeys = [...seenKeys];
    for (let i = 0; i < createKeys.length; i += 100) {
      const { data, error } = await supabase
        .from("players")
        .select("name, search_key")
        .in("search_key", createKeys.slice(i, i + 100));
      if (error) return fail(GENERIC);
      const found = new Set((data ?? []).map((p) => p.search_key));
      for (const c of creates)
        if (found.has(keyOf(c.name)) && !clashes.includes(tidy(c.name))) clashes.push(tidy(c.name));
    }
    if (clashes.length > 0)
      return fail(
        `${list(clashes)} already exists — pick them in the preview, or add a disambiguator in Players.`,
      );

    const { data: existing, error: existingError } = await supabase
      .from("auction_lots")
      .select("player_id")
      .eq("auction_id", auctionId);
    if (existingError) return fail(GENERIC);
    const inPool = new Set((existing ?? []).map((l) => l.player_id));
    const already = ids.filter((id) => inPool.has(id));
    if (already.length > 0)
      return fail(`Already in the pool: ${list(already.map(nameOf))}. Nothing was added.`);

    // Last season's club: the whole previous squad list, matched in memory.
    const prevNumber = ((auction.seasons as { number: number } | null)?.number ?? 0) - 1;
    const { data: prev, error: prevError } = await supabase
      .from("seasons")
      .select("id")
      .eq("number", prevNumber)
      .maybeSingle();
    if (prevError) return fail(READ_FAIL);
    const prevClub = new Map<string, string>();
    if (prev) {
      for (let i = 0; ; i += 1000) {
        const { data: spells, error } = await supabase
          .from("roster_memberships")
          .select("player_id, joined_on, left_on, teams(name)")
          .eq("season_id", prev.id)
          .order("joined_on", { ascending: true })
          .order("left_on", { ascending: true, nullsFirst: false })
          .range(i, i + 999);
        if (error) return fail(READ_FAIL);
        // Later spells overwrite earlier ones: the latest (or open) spell wins.
        for (const s of spells ?? [])
          prevClub.set(s.player_id, (s.teams as { name: string } | null)?.name ?? "");
        if ((spells?.length ?? 0) < 1000) break;
      }
    }

    // --- write ----------------------------------------------------------
    // One statement: all new players are created, or none.
    let created: { id: string; name: string }[] = [];
    if (creates.length > 0) {
      const { data, error } = await supabase
        .from("players")
        .insert(creates.map((c) => ({ name: tidy(c.name), position: c.position })))
        .select("id, name");
      if (error || !data || data.length !== creates.length)
        return fail(
          error?.code === "23505"
            ? "One of the new players already exists. Nothing was changed."
            : "Could not create the new players. Nothing was changed.",
        );
      created = data;
      invalidate(["players"], ["/admin/players", "/admin/auction"]);
    }
    const createdByName = new Map(created.map((c) => [c.name, c.id]));

    const rows: { player_id: string; position: Position }[] = [];
    for (const d of decisions) {
      if (d.action === "skip") continue;
      if (d.action === "assign") rows.push({ player_id: d.playerId, position: d.position });
      else rows.push({ player_id: createdByName.get(tidy(d.name))!, position: d.position });
    }

    const orphaned = (reason: string) =>
      `${created.length} new players were created but not added to the pool: ${list(created.map((c) => c.name))}. Paste them again — they will now match. (${reason})`;

    const payload = rows.map((r) => ({ ...r, prev_club_name: prevClub.get(r.player_id) ?? null }));
    const { data: added, error } = await supabase.rpc("auction_add_lots", {
      p_auction: auctionId,
      p_rows: payload,
    });
    if (error) {
      const reason =
        error.code === "P0001"
          ? error.message
          : error.code === "23505"
            ? "A player is already in the pool or listed twice — nothing was added."
            : "That did not work. Nothing was added.";
      if (created.length === 0) return fail(reason);
      await writeAudit(actor, {
        action: "auction.pool_failed",
        entity: "auctions",
        entityId: auctionId,
        after: { created, reason },
      });
      return fail(orphaned(reason));
    }

    await writeAudit(actor, {
      action: "auction.pool",
      entity: "auctions",
      entityId: auctionId,
      after: { added, created, assigned: assigns.length },
    });
    return { ...ok, added: added as number };
  });
}
