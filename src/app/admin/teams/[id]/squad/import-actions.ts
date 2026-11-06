"use server";

import { revalidatePath } from "next/cache";
import { expire } from "@/server/admin/expire";
import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { guarded, ok, fail, type ActionResult } from "@/server/admin/shared";
import { transferPlayer } from "@/server/admin/transfer";
import { findPlayers, describePlayer, NEAR_MATCH } from "@/server/admin/players";
import { parseSquadList, type Position } from "@/lib/squad-list";

/**
 * Importing a squad from the auction sheet.
 *
 * Two steps, and the first one writes nothing. A screen that matched names and
 * saved them in the same breath would be a screen that quietly creates
 * duplicates whenever it guesses wrong — so the preview is the product, and
 * applying it is the easy part.
 */

export type ImportCandidate = {
  id: string;
  name: string;
  description: string;
  score: number;
};

export type ImportRow = {
  /** What the parser read from the line. */
  name: string;
  position: Position | null;
  jersey: number | null;
  source: string;
  /** Where it landed, and why. */
  verdict: "matched" | "ambiguous" | "new";
  candidates: ImportCandidate[];
  /** For a new player who is one letter from somebody who exists. */
  warning: string | null;
};

/** Above this, two names are the same person unless somebody says otherwise. */
const CERTAIN = 0.85;

export async function previewSquadList(text: string): Promise<ImportRow[]> {
  await requireCapability("players.manage");

  const parsed = parseSquadList(text);
  const rows: ImportRow[] = [];

  for (const line of parsed) {
    const found = await findPlayers(line.name, 5);
    const candidates = found.map((player) => ({
      id: player.id,
      name: player.name,
      description: describePlayer(player),
      score: player.score,
    }));

    const certain = candidates.filter((candidate) => candidate.score >= CERTAIN);
    const close = candidates.filter((candidate) => candidate.score >= NEAR_MATCH);

    let verdict: ImportRow["verdict"];
    let warning: string | null = null;

    if (certain.length === 1) {
      verdict = "matched";
    } else if (close.length > 0) {
      // Either several are plausible, or one is plausible without being
      // certain. Both are questions for a person, not for a threshold.
      verdict = "ambiguous";
    } else {
      verdict = "new";
      const nearest = candidates[0];
      if (nearest && nearest.score >= 0.3) {
        warning = `Close to ${nearest.name} — ${nearest.description}`;
      }
    }

    rows.push({
      name: line.name,
      position: line.position,
      jersey: line.jersey,
      source: line.source,
      verdict,
      candidates: verdict === "matched" ? certain : close.length > 0 ? close : candidates,
      warning,
    });
  }

  return rows;
}

/** One decision per line, made on the preview screen. */
export type ImportDecision =
  | {
      action: "assign";
      playerId: string;
      position: Position | null;
      jersey: number | null;
    }
  | { action: "create"; name: string; position: Position; jersey: number | null }
  | { action: "skip" };

export async function applySquadList(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("players.manage");
    const supabase = await authedClient();

    const teamId = String(formData.get("team_id") ?? "");
    if (!teamId) return fail("Missing club.");

    let decisions: ImportDecision[];
    try {
      decisions = JSON.parse(String(formData.get("decisions") ?? "[]"));
    } catch {
      return fail("Could not read the import.");
    }
    if (!Array.isArray(decisions) || decisions.length === 0) {
      return fail("Nothing to import.");
    }

    let assigned = 0;
    let created = 0;
    const problems: string[] = [];

    for (const decision of decisions) {
      if (decision.action === "skip") continue;

      let playerId: string | null = null;
      let name = "";

      if (decision.action === "create") {
        const { data: madeRow, error } = await supabase
          .from("players")
          .insert({
            team_id: teamId,
            name: decision.name,
            position: decision.position,
            jersey_no: decision.jersey,
          })
          .select("id")
          .maybeSingle();

        if (error) {
          // The unique key caught a duplicate the preview did not — better
          // here than in the archive, and it names who already exists.
          problems.push(
            error.code === "23505"
              ? `${decision.name}: a player with that name already exists`
              : `${decision.name}: ${error.message}`,
          );
          continue;
        }
        playerId = madeRow?.id ?? null;
        name = decision.name;
      } else {
        const { data: player } = await supabase
          .from("players")
          .select("id, name, team_id, status, position, jersey_no")
          .eq("id", decision.playerId)
          .maybeSingle();

        if (!player) {
          problems.push("A player on the list no longer exists");
          continue;
        }
        if (player.status === "retired") {
          problems.push(`${player.name} is retired — reinstate them first`);
          continue;
        }

        const { error } = await supabase
          .from("players")
          .update({
            position: decision.position ?? player.position,
            jersey_no: decision.jersey ?? player.jersey_no,
          })
          .eq("id", player.id);

        if (error) {
          problems.push(`${player.name}: ${error.message}`);
          continue;
        }
        playerId = player.id;
        name = player.name;
      }

      if (!playerId) continue;

      // The move and its squad history, as one write. For a player created
      // just now, who is already at the club, it only opens the spell.
      const problem = await transferPlayer(supabase, playerId, teamId);
      if (problem) {
        problems.push(`${name}: ${problem}`);
        continue;
      }
      if (decision.action === "create") created++;
      else assigned++;
    }

    await writeAudit(actor, {
      action: "squad.import",
      entity: "teams",
      entityId: teamId,
      after: { assigned, created, skipped: problems.length },
    });

    expire("players", "roster_memberships");
    revalidatePath(`/admin/teams/${teamId}/squad`);
    expire("players", "roster_memberships");
    revalidatePath("/admin/players");

    if (problems.length > 0) {
      return fail(
        `${assigned + created} imported. ${problems.length} could not be: ${problems
          .slice(0, 3)
          .join("; ")}${problems.length > 3 ? "…" : ""}`,
      );
    }

    return ok;
  });
}
