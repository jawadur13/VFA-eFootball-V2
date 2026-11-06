"use server";

import { revalidatePath } from "next/cache";
import { expire } from "@/server/admin/expire";
import { roundRobin, BYE } from "@/lib/fixtures";
import { validateWiring } from "@/lib/bracket-wiring";
import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";

import { ok, fail, guarded, type ActionResult } from "@/server/admin/shared";

function revalidateCompetition(slug: string) {
  expire("matches", "rounds", "stages");
  revalidatePath(`/admin/competitions/${slug}`);
  // The public pages are prerendered now, so they only refresh when told to.
  expire("matches", "rounds", "stages");
  revalidatePath(`/competitions/${slug}`);
  expire("matches", "rounds", "stages");
  revalidatePath("/competitions");
  expire("matches", "rounds", "stages");
  revalidatePath("/standings");
  expire("matches", "rounds", "stages");
  revalidatePath("/fixtures");
  expire("matches", "rounds", "stages");
  revalidatePath("/results");
  expire("matches", "rounds", "stages");
  revalidatePath("/schedule");
  expire("matches", "rounds", "stages");
  revalidatePath("/");
}

/**
 * Auto-generate round-robin fixtures for a league stage, or for every group in
 * a group stage. Replaces the stage's existing rounds/matches, so it is
 * re-runnable until a result exists. VPL uses a double round-robin; groups use
 * a single round.
 *
 * The replacement is the `regenerate_stage_fixtures` RPC: one transaction, run
 * as the signed-in admin so RLS and the closed-season lock apply, and it
 * refuses outright if any match in the stage is played or live. Because it
 * deletes a whole stage, the form must carry the typed word REGENERATE.
 */
export async function generateRounds(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("fixtures.manage");
    const supabase = await authedClient();

    const stageId = String(formData.get("stage_id") ?? "");
    const slug = String(formData.get("slug") ?? "");
    if (!stageId) return fail("Missing stage id.");
    if (formData.get("confirm") !== "REGENERATE")
      return fail("Type REGENERATE to confirm.");

    const { data: stage, error: stageError } = await supabase
      .from("stages")
      .select("id, type, competition_id")
      .eq("id", stageId)
      .single();
    if (stageError || !stage) return fail("Stage not found.");

    const { data: comp } = await supabase
      .from("competitions")
      .select("code, format")
      .eq("id", stage.competition_id)
      .single();

    if (!comp) return fail("Competition not found.");

    if (comp.code === "VPL" && stage.type !== "league")
      return fail("VPL can only generate fixtures for league stages.");
    if (comp.code === "VCL" && stage.type !== "group")
      return fail(
        "VCL can only generate fixtures for group stages. Use manual creation for Swiss/knockout.",
      );
    if (comp.code === "VCC" || comp.code === "VSS")
      return fail(`${comp.code} uses manual match creation, not generation.`);
    if (stage.type === "knockout")
      return fail("Knockout stages use manual match creation, not generation.");
    if (stage.type === "swiss")
      return fail("Swiss stages use manual match creation, not generation.");

    // The competition decides, not the form: VPL is a double round-robin by rule
    // (docs/references/tournaments/01), VCL groups play each other once.
    const doubleRound = comp.code === "VPL";

    // Determine the team buckets: one bucket for a league, one per group.
    type Bucket = { groupId: string | null; teamIds: string[] };
    const buckets: Bucket[] = [];

    if (stage.type === "group") {
      const { data: groups } = await supabase
        .from("groups")
        .select("id, group_teams(team_id)")
        .eq("stage_id", stageId)
        .order("order");
      if (!groups || groups.length === 0)
        return fail("Create groups and assign teams first.");
      for (const g of groups) {
        const teamIds = (g.group_teams ?? []).map((gt) => gt.team_id);
        buckets.push({ groupId: g.id, teamIds });
      }
    } else {
      const { data: participants } = await supabase
        .from("competition_teams")
        .select("team_id")
        .eq("competition_id", stage.competition_id);
      const teamIds = (participants ?? []).map((p) => p.team_id);
      buckets.push({ groupId: null, teamIds });
    }

    if (buckets.every((b) => b.teamIds.length < 2))
      return fail("Need at least two teams to generate fixtures.");

    // One entry per bucket per matchday; the RPC folds entries that share a
    // number into a single round so matchdays line up across groups.
    const rounds: {
      number: number;
      group_id: string | null;
      pairings: { home: string; away: string }[];
      bye_team: string | null;
    }[] = [];
    for (const bucket of buckets) {
      if (bucket.teamIds.length < 2) continue;
      roundRobin(bucket.teamIds, doubleRound).forEach((r, i) => {
        rounds.push({
          number: i + 1,
          group_id: bucket.groupId,
          pairings: r.pairings.map((p) => ({ home: p.home, away: p.away })),
          bye_team: r.byeTeam && r.byeTeam !== BYE ? r.byeTeam : null,
        });
      });
    }

    const { error } = await supabase.rpc("regenerate_stage_fixtures", {
      p_stage_id: stageId,
      p_rounds: rounds,
    });
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "fixtures.regenerate",
      entity: "stage",
      entityId: stageId,
      after: { rounds: new Set(rounds.map((r) => r.number)).size },
    });
    revalidateCompetition(slug);
    return ok;
  });
}

// ---------------------------------------------------------------------------
// Manual match creation (Swiss / knockout) + bracket wiring
// ---------------------------------------------------------------------------
export async function createMatch(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("fixtures.manage");
    const supabase = await authedClient();

    const stageId = String(formData.get("stage_id") ?? "");
    const competitionId = String(formData.get("competition_id") ?? "");
    const slug = String(formData.get("slug") ?? "");
    const homeTeamId = String(formData.get("home_team_id") ?? "") || null;
    const awayTeamId = String(formData.get("away_team_id") ?? "") || null;
    const bracketSlot = String(formData.get("bracket_slot") ?? "").trim() || null;
    const twoLegged = formData.get("is_two_legged") === "on";

    if (!stageId || !competitionId) return fail("Missing stage/competition.");
    if (homeTeamId && awayTeamId && homeTeamId === awayTeamId)
      return fail("Home and away teams must differ.");

    const { data: stageInfo } = await supabase
      .from("stages")
      .select("type, competition_id, competitions(code, config)")
      .eq("id", stageId)
      .maybeSingle();

    if (!stageInfo) return fail("Stage not found.");
    if (stageInfo.competition_id !== competitionId)
      return fail("That stage belongs to a different competition.");

    if (stageInfo.type === "league" || stageInfo.type === "group") {
      return fail(
        "League and group fixtures are generated, not created by hand. Use " +
          "Generate fixtures on the Stages tab.",
      );
    }

    if (stageInfo.type === "swiss" && (!homeTeamId || !awayTeamId)) {
      return fail("Swiss matches need both clubs — only knockout ties may hold TBD slots.");
    }

    // A knockout tie inherits the competition's two-legged setting unless the
    // form overrides it, so the toggle on the competition actually does something.
    const config = (stageInfo.competitions?.config ?? {}) as { two_legged_ko?: boolean };
    const isTwoLegged =
      formData.get("is_two_legged") === null ? Boolean(config.two_legged_ko) : twoLegged;

    /*
      A tie is a pairing, and the two matches under it are the football (0025).
      They are created with it, in one database call (0043), rather than left for
      later because a tie on its own has nowhere to enter a score: the scores
      live on the legs. One call is one transaction, so a tie can never exist
      without its legs.

      Neither leg has a Gameweek yet: they are played a week apart and each gets
      its own, assigned from the match's page like every other fixture. A fixture
      with no Gameweek stays unpublished (D36), so nothing appears on the site
      until somebody says when. The venues swap in the second leg.

      The clubs may still be TBD, waiting on the round below. 0027 carries them
      down as soon as the bracket advances.
    */
    const { data: tieId, error } = await supabase.rpc("create_knockout_tie", {
      p_competition: competitionId,
      p_stage: stageId,
      p_home: homeTeamId as string,
      p_away: awayTeamId as string,
      p_bracket_slot: bracketSlot as string,
      p_two_legged: isTwoLegged,
    });
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "fixtures.match.create",
      entity: "matches",
      entityId: tieId ?? stageId,
      after: {
        stage_id: stageId,
        home_team_id: homeTeamId,
        away_team_id: awayTeamId,
        bracket_slot: bracketSlot,
        two_legged: isTwoLegged,
      },
    });

    revalidateCompetition(slug);
    return ok;
  });
}

export async function wireBracket(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("fixtures.manage");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    const slug = String(formData.get("slug") ?? "");
    const nextMatchId = String(formData.get("next_match_id") ?? "") || null;
    const nextSlotRaw = String(formData.get("next_slot") ?? "");
    const nextSlot = nextSlotRaw === "home" || nextSlotRaw === "away" ? nextSlotRaw : null;
    if (!id) return fail("Missing match id.");
    if (nextMatchId && !nextSlot) return fail("Choose home or away for the slot.");

    // The source's competition, plus the target wherever it lives, so a
    // cross-competition target is seen and refused rather than not found.
    const cols = "id, competition_id, next_match_id, next_slot, is_two_legged, tie_id, leg";
    const { data: source, error: sourceError } = await supabase
      .from("matches")
      .select(cols)
      .eq("id", id)
      .maybeSingle();
    if (sourceError) return fail("Could not read the bracket. Try again.");
    if (!source) return fail("That match was not found.");

    const { data: rows, error: rowsError } = await supabase
      .from("matches")
      .select(cols)
      .eq("competition_id", source.competition_id);
    if (rowsError) return fail("Could not read the bracket. Try again.");
    const list = [...(rows ?? [])];
    if (nextMatchId && !list.some((m) => m.id === nextMatchId)) {
      const { data: target, error: targetError } = await supabase
        .from("matches")
        .select(cols)
        .eq("id", nextMatchId)
        .maybeSingle();
      if (targetError) return fail("Could not read the bracket. Try again.");
      if (target) list.push(target);
    }

    const invalid = validateWiring(
      list.map((m) => ({
        id: m.id,
        competitionId: m.competition_id,
        nextMatchId: m.next_match_id,
        nextSlot: m.next_slot,
        isTwoLegged: m.is_two_legged,
        tieId: m.tie_id,
        leg: m.leg,
      })),
      id,
      nextMatchId,
      nextSlot,
    );
    if (invalid) return fail(invalid);

    const { error } = await supabase
      .from("matches")
      .update({ next_match_id: nextMatchId, next_slot: nextSlot })
      .eq("id", id);
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "fixtures.bracket.wire",
      entity: "matches",
      entityId: id,
      before: { next_match_id: source.next_match_id, next_slot: source.next_slot },
      after: { next_match_id: nextMatchId, next_slot: nextSlot },
    });
    revalidateCompetition(slug);
    return ok;
  });
}

export async function deleteMatch(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("fixtures.manage");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    const slug = String(formData.get("slug") ?? "");
    if (!id) return fail("Missing match id.");

    // Read before the delete, or there is nothing left to name in the log.
    const { data: before } = await supabase
      .from("matches")
      .select("stage_id, round_id, bracket_slot, status, home_team_id, away_team_id")
      .eq("id", id)
      .maybeSingle();

    const { error } = await supabase.from("matches").delete().eq("id", id);
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "fixtures.match.delete",
      entity: "matches",
      entityId: id,
      before: before ?? undefined,
    });
    revalidateCompetition(slug);
    return ok;
  });
}

// ---------------------------------------------------------------------------
// Round CRUD + move-match-to-round (manual rounds for KO/Swiss, extra rounds
// for league/group, and moving a match between rounds)
// ---------------------------------------------------------------------------
export async function createRound(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("fixtures.manage");
    const supabase = await authedClient();

    const stageId = String(formData.get("stage_id") ?? "");
    const slug = String(formData.get("slug") ?? "");
    const number = Number(formData.get("number") ?? 0);
    const label = String(formData.get("label") ?? "").trim();

    if (!stageId) return fail("Missing stage id.");
    if (!Number.isInteger(number) || number < 1)
      return fail("Round number must be a positive integer.");

    const { data: created, error } = await supabase
      .from("rounds")
      .insert({
        stage_id: stageId,
        number,
        label: label || `Round ${number}`,
      })
      .select("id")
      .maybeSingle();
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "fixtures.round.create",
      entity: "rounds",
      entityId: created?.id ?? stageId,
      after: { stage_id: stageId, number, label: label || `Round ${number}` },
    });
    revalidateCompetition(slug);
    return ok;
  });
}

export async function updateRound(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("fixtures.manage");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    const slug = String(formData.get("slug") ?? "");
    const number = Number(formData.get("number") ?? 0);
    const label = String(formData.get("label") ?? "").trim();

    if (!id) return fail("Missing round id.");
    if (!Number.isInteger(number) || number < 1)
      return fail("Round number must be a positive integer.");

    const { data: before } = await supabase
      .from("rounds")
      .select("number, label")
      .eq("id", id)
      .maybeSingle();

    const { error } = await supabase
      .from("rounds")
      .update({ number, label: label || `Round ${number}` })
      .eq("id", id);
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "fixtures.round.update",
      entity: "rounds",
      entityId: id,
      before: before ?? undefined,
      after: { number, label: label || `Round ${number}` },
    });
    revalidateCompetition(slug);
    return ok;
  });
}

export async function deleteRound(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("fixtures.manage");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    const slug = String(formData.get("slug") ?? "");
    if (!id) return fail("Missing round id.");

    // matches.round_id is ON DELETE SET NULL, so matches survive and fall back
    // into the "Unassigned" bucket.
    const { data: before } = await supabase
      .from("rounds")
      .select("stage_id, number, label")
      .eq("id", id)
      .maybeSingle();

    const { error } = await supabase.from("rounds").delete().eq("id", id);
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "fixtures.round.delete",
      entity: "rounds",
      entityId: id,
      before: before ?? undefined,
    });
    revalidateCompetition(slug);
    return ok;
  });
}

async function checkTeamRoundConflict(
  matchId: string,
  roundId: string | null,
): Promise<string | null> {
  if (!roundId) return null;
  const supabase = await authedClient();
  const { data: match } = await supabase
    .from("matches")
    .select("home_team_id, away_team_id, stage_id, group_id")
    .eq("id", matchId)
    .single();
  if (!match) return "Match not found.";
  const teamIds = [match.home_team_id, match.away_team_id].filter(Boolean);
  if (teamIds.length === 0) return null;

  let query = supabase
    .from("matches")
    .select("id")
    .eq("round_id", roundId)
    .neq("id", matchId)
    .neq("status", "bye")
    .in("home_team_id", teamIds);
  let { data: conflicts } = await query;
  if (conflicts && conflicts.length > 0)
    return "One or both teams already have a match in this round.";

  query = supabase
    .from("matches")
    .select("id")
    .eq("round_id", roundId)
    .neq("id", matchId)
    .neq("status", "bye")
    .in("away_team_id", teamIds);
  ({ data: conflicts } = await query);
  if (conflicts && conflicts.length > 0)
    return "One or both teams already have a match in this round.";

  return null;
}

export async function assignRound(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("fixtures.manage");
    const supabase = await authedClient();

    const id = String(formData.get("id") ?? "");
    const slug = String(formData.get("slug") ?? "");
    const roundRaw = String(formData.get("round_id") ?? "");
    const roundId = roundRaw && roundRaw !== "__none__" ? roundRaw : null;
    if (!id) return fail("Missing match id.");

    const conflict = await checkTeamRoundConflict(id, roundId);
    if (conflict) return fail(conflict);

    const { error } = await supabase
      .from("matches")
      .update({ round_id: roundId })
      .eq("id", id);
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "fixtures.round.assign",
      entity: "matches",
      entityId: id,
      after: { round_id: roundId },
    });
    revalidateCompetition(slug);
    return ok;
  });
}

/**
 * Bulk-assign every match in a round to one Gameweek (or clear it).
 *
 * Every match **except the legs of a two-legged tie, and the ties above them**.
 *
 * A knockout round holds four kinds of row at once now: single matches, the two
 * legs of each tie, the tie itself, and any supermatch. The legs are played a
 * week apart — that is the whole of 0025 — so one bulk assign would collapse
 * Leg 1 and Leg 2 into the same week and silently undo it. A leg's week is
 * entered on the leg; the tie's follows its second leg (0028).
 *
 * Skipping them beats refusing the whole action: the Final, the Third Place
 * Playoff and the supermatches are in the same rounds and this is exactly the
 * right way to give those a week.
 */
export async function assignRoundToGameweek(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("fixtures.manage");
    const supabase = await authedClient();

    const roundId = String(formData.get("round_id") ?? "");
    const slug = String(formData.get("slug") ?? "");
    const weekRaw = String(formData.get("gameweek_id") ?? "");
    const weekId = weekRaw && weekRaw !== "__none__" ? weekRaw : null;
    if (!roundId) return fail("Missing round id.");

    const { error } = await supabase
      .from("matches")
      .update({ gameweek_id: weekId })
      .eq("round_id", roundId)
      .is("tie_id", null)
      .eq("is_two_legged", false);
    if (error) return fail(error.message);

    await writeAudit(actor, {
      action: "fixtures.round.gameweek",
      entity: "rounds",
      entityId: roundId,
      after: { gameweek_id: weekId },
    });
    revalidateCompetition(slug);
    return ok;
  });
}
