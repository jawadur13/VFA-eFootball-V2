"use server";

import { revalidatePath } from "next/cache";
import { expire } from "@/server/admin/expire";
import { requireCapability } from "@/server/auth";
import { authedClient, serviceClient } from "@/server/db";

import { ok, fail, type ActionResult } from "@/server/admin/shared";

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

type Pairing = { home: string; away: string };

/**
 * Circle-method round-robin scheduler.
 *
 * Fixes team[0], rotates the rest. For an odd count we add a BYE marker so
 * every team sits out exactly once. `doubleRound` appends the reverse fixtures
 * (swapped home/away) as the second half of the season. Home/away is alternated
 * per round to keep the schedule balanced.
 *
 * Returns rounds: an array (per matchday) of pairings. A pairing whose home or
 * away is the BYE marker is dropped (that team has a bye that round).
 */
const BYE = "__bye__";

function roundRobin(teamIds: string[], doubleRound: boolean): { pairings: Pairing[]; byeTeam: string | null }[] {
  const teams = [...teamIds];
  if (teams.length % 2 === 1) {
    teams.push(BYE);
  }

  const n = teams.length;
  const half = n / 2;
  const rounds: { pairings: Pairing[]; byeTeam: string | null }[] = [];
  const rotating = teams.slice(1);

  for (let r = 0; r < n - 1; r++) {
    const order = [teams[0], ...rotating];
    const pairings: Pairing[] = [];
    let roundBye: string | null = null;
    for (let i = 0; i < half; i++) {
      const a = order[i];
      const b = order[n - 1 - i];
      if (a === BYE || b === BYE) {
        roundBye = a === BYE ? b : a;
        continue;
      }
      const pairing =
        r % 2 === 0 ? { home: a, away: b } : { home: b, away: a };
      pairings.push(pairing);
    }
    rounds.push({ pairings, byeTeam: roundBye });
    rotating.unshift(rotating.pop()!);
  }

  if (doubleRound) {
    const second = rounds.map((r) => ({
      pairings: r.pairings.map((p) => ({ home: p.away, away: p.home })),
      byeTeam: r.byeTeam,
    }));
    return [...rounds, ...second];
  }
  return rounds;
}

/**
 * Auto-generate round-robin fixtures for a league stage, or for every group in
 * a group stage. Clears existing rounds/matches for the stage first so it is
 * safely re-runnable. VPL uses a double round-robin; groups use a single round.
 */
export async function generateRounds(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireCapability("fixtures.manage");
  const supabase = await authedClient();
  const admin = serviceClient();

  const stageId = String(formData.get("stage_id") ?? "");
  const slug = String(formData.get("slug") ?? "");
  if (!stageId) return fail("Missing stage id.");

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
    return fail("VCL can only generate fixtures for group stages. Use manual creation for Swiss/knockout.");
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

  // Wipe existing rounds + matches for this stage (re-runnable). Matches cascade
  // from rounds? No — matches.round_id is SET NULL; delete matches explicitly.
  await admin.from("matches").delete().eq("stage_id", stageId);
  await admin.from("rounds").delete().eq("stage_id", stageId);

  // Build a per-matchday plan across all buckets so round numbers line up.
  const perBucketRounds = buckets.map((b) => ({
    groupId: b.groupId,
    rounds: b.teamIds.length >= 2 ? roundRobin(b.teamIds, doubleRound) : [],
  }));
  const maxRounds = Math.max(
    0,
    ...perBucketRounds.map((b) => b.rounds.length),
  );

  for (let r = 0; r < maxRounds; r++) {
    const { data: roundRow, error: roundError } = await admin
      .from("rounds")
      .insert({
        stage_id: stageId,
        number: r + 1,
        label: `Round ${r + 1}`,
      })
      .select("id")
      .single();
    if (roundError || !roundRow) return fail(roundError?.message ?? "Round insert failed.");

    const matchRows: {
      competition_id: string;
      stage_id: string;
      group_id: string | null;
      round_id: string;
      home_team_id: string | null;
      away_team_id: string | null;
      status: "scheduled" | "bye";
    }[] = [];

    for (const bucket of perBucketRounds) {
      const roundData = bucket.rounds[r];
      if (!roundData) continue;
      for (const p of roundData.pairings) {
        matchRows.push({
          competition_id: stage.competition_id,
          stage_id: stageId,
          group_id: bucket.groupId,
          round_id: roundRow.id,
          home_team_id: p.home,
          away_team_id: p.away,
          status: "scheduled" as const,
        });
      }
      if (roundData.byeTeam && roundData.byeTeam !== BYE) {
        matchRows.push({
          competition_id: stage.competition_id,
          stage_id: stageId,
          group_id: bucket.groupId,
          round_id: roundRow.id,
          home_team_id: roundData.byeTeam,
          away_team_id: null,
          status: "bye" as const,
        });
      }
    }

    if (matchRows.length > 0) {
      const { error: matchError } = await admin.from("matches").insert(matchRows);
      if (matchError) return fail(matchError.message);
    }
  }

  revalidateCompetition(slug);
  return ok;
}

// ---------------------------------------------------------------------------
// Manual match creation (Swiss / knockout) + bracket wiring
// ---------------------------------------------------------------------------
export async function createMatch(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireCapability("fixtures.manage");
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
    formData.get("is_two_legged") === null
      ? Boolean(config.two_legged_ko)
      : twoLegged;

  const { error } = await supabase.from("matches").insert({
    competition_id: competitionId,
    stage_id: stageId,
    home_team_id: homeTeamId,
    away_team_id: awayTeamId,
    bracket_slot: bracketSlot,
    is_two_legged: isTwoLegged,
    status: "scheduled",
  });
  if (error) return fail(error.message);
  revalidateCompetition(slug);
  return ok;
}

export async function wireBracket(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireCapability("fixtures.manage");
  const supabase = await authedClient();

  const id = String(formData.get("id") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const nextMatchId = String(formData.get("next_match_id") ?? "") || null;
  const nextSlotRaw = String(formData.get("next_slot") ?? "");
  const nextSlot =
    nextSlotRaw === "home" || nextSlotRaw === "away" ? nextSlotRaw : null;
  if (!id) return fail("Missing match id.");

  const { error } = await supabase
    .from("matches")
    .update({ next_match_id: nextMatchId, next_slot: nextSlot })
    .eq("id", id);
  if (error) return fail(error.message);
  revalidateCompetition(slug);
  return ok;
}

export async function deleteMatch(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireCapability("fixtures.manage");
  const supabase = await authedClient();

  const id = String(formData.get("id") ?? "");
  const slug = String(formData.get("slug") ?? "");
  if (!id) return fail("Missing match id.");

  const { error } = await supabase.from("matches").delete().eq("id", id);
  if (error) return fail(error.message);
  revalidateCompetition(slug);
  return ok;
}

// ---------------------------------------------------------------------------
// Round CRUD + move-match-to-round (manual rounds for KO/Swiss, extra rounds
// for league/group, and moving a match between rounds)
// ---------------------------------------------------------------------------
export async function createRound(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireCapability("fixtures.manage");
  const supabase = await authedClient();

  const stageId = String(formData.get("stage_id") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const number = Number(formData.get("number") ?? 0);
  const label = String(formData.get("label") ?? "").trim();

  if (!stageId) return fail("Missing stage id.");
  if (!Number.isInteger(number) || number < 1)
    return fail("Round number must be a positive integer.");

  const { error } = await supabase.from("rounds").insert({
    stage_id: stageId,
    number,
    label: label || `Round ${number}`,
  });
  if (error) return fail(error.message);
  revalidateCompetition(slug);
  return ok;
}

export async function updateRound(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireCapability("fixtures.manage");
  const supabase = await authedClient();

  const id = String(formData.get("id") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const number = Number(formData.get("number") ?? 0);
  const label = String(formData.get("label") ?? "").trim();

  if (!id) return fail("Missing round id.");
  if (!Number.isInteger(number) || number < 1)
    return fail("Round number must be a positive integer.");

  const { error } = await supabase
    .from("rounds")
    .update({ number, label: label || `Round ${number}` })
    .eq("id", id);
  if (error) return fail(error.message);
  revalidateCompetition(slug);
  return ok;
}

export async function deleteRound(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireCapability("fixtures.manage");
  const supabase = await authedClient();

  const id = String(formData.get("id") ?? "");
  const slug = String(formData.get("slug") ?? "");
  if (!id) return fail("Missing round id.");

  // matches.round_id is ON DELETE SET NULL, so matches survive and fall back
  // into the "Unassigned" bucket.
  const { error } = await supabase.from("rounds").delete().eq("id", id);
  if (error) return fail(error.message);
  revalidateCompetition(slug);
  return ok;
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
  if (conflicts && conflicts.length > 0) return "One or both teams already have a match in this round.";

  query = supabase
    .from("matches")
    .select("id")
    .eq("round_id", roundId)
    .neq("id", matchId)
    .neq("status", "bye")
    .in("away_team_id", teamIds);
  ({ data: conflicts } = await query);
  if (conflicts && conflicts.length > 0) return "One or both teams already have a match in this round.";

  return null;
}

export async function assignRound(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireCapability("fixtures.manage");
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
  revalidateCompetition(slug);
  return ok;
}

// Bulk-assign every match in a round to one Gameweek (or clear it).
export async function assignRoundToGameweek(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireCapability("fixtures.manage");
  const supabase = await authedClient();

  const roundId = String(formData.get("round_id") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const weekRaw = String(formData.get("gameweek_id") ?? "");
  const weekId = weekRaw && weekRaw !== "__none__" ? weekRaw : null;
  if (!roundId) return fail("Missing round id.");

  const { error } = await supabase
    .from("matches")
    .update({ gameweek_id: weekId })
    .eq("round_id", roundId);
  if (error) return fail(error.message);
  revalidateCompetition(slug);
  return ok;
}
