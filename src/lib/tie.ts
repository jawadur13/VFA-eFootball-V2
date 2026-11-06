/**
 * A leg is a match. A tie is a pairing.
 *
 * Season 8's Champions League had six two-legged ties, and for as long as the
 * legs lived in a child table every list on the site was wrong about them: a
 * club's record was short by the games it had actually played, a 6–6 aggregate
 * counted as a draw for both clubs when each had won one leg, and half the cup
 * sat in the Gameweek of the *other* leg. Migration 0025 made every leg an
 * ordinary `matches` row and left the tie as a bracket node.
 *
 * That leaves one rule for everything that lists football:
 *
 *   **A game is any match that is not a tie node.**
 *
 * The bracket — and only the bracket — uses the opposite. Nothing else needs a
 * special case, which is the entire point of the change; the rule is here as a
 * function rather than as `!m.isTwoLegged` written out in fourteen places,
 * because fourteen copies is how one of them ends up saying something else.
 */

/** Just enough of a match to tell a game from a bracket node. */
export type TieShaped = {
  /** True on the tie itself. A leg is an ordinary match and is false. */
  isTwoLegged: boolean;
  /** Set on a leg, pointing at its tie. Null on everything else. */
  tieId: string | null;
  /** 1 or 2 on a leg, null on everything else. */
  leg: number | null;
};

/** A bracket node: a pairing that was decided over two matches. */
export function isTieNode(m: TieShaped): boolean {
  return m.isTwoLegged;
}

/**
 * A game somebody played. The rule above, and the one every list wants.
 *
 * Note what this deliberately does *not* say: it does not say "not a leg". A
 * leg is a game — that is the whole reason for the change — so a fixture list,
 * a club's record and the site's match count all include it.
 */
export function isGame(m: TieShaped): boolean {
  return !m.isTwoLegged;
}

/** Half of a two-legged tie, as opposed to a stand-alone match. */
export function isLeg(m: TieShaped): boolean {
  return m.tieId !== null;
}

export function games<T extends TieShaped>(list: readonly T[]): T[] {
  return list.filter(isGame);
}

export function tieNodes<T extends TieShaped>(list: readonly T[]): T[] {
  return list.filter(isTieNode);
}

/**
 * "Leg 1 of 2", or nothing at all.
 *
 * Every tie here is over two legs; there is no competition in VFA history with
 * a three-legged one, and "of 2" is written rather than counted so that a card
 * showing leg 1 does not have to have loaded leg 2 to say so.
 */
export function legLabel(m: Pick<TieShaped, "leg">): string | null {
  return m.leg === null ? null : `Leg ${m.leg} of 2`;
}

/**
 * The round, with the leg after it — "Quarter Final · Leg 2 of 2".
 *
 * Both parts are optional and either may be missing: an imported cup match has
 * no round, and an ordinary match has no leg.
 */
export function roundWithLeg(
  roundLabel: string | null,
  m: Pick<TieShaped, "leg">,
): string | null {
  const leg = legLabel(m);
  if (!roundLabel) return leg;
  return leg ? `${roundLabel} · ${leg}` : roundLabel;
}

/** A tie, as much of it as its legs need to show the aggregate. */
export type TieResult = {
  id: string;
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeScore: number | null;
  awayScore: number | null;
  winnerTeamId: string | null;
  status: string;
};

/** A leg, as much of it as is needed to orient the aggregate. */
export type LegSided = {
  tieId: string | null;
  homeTeamId: string | null;
  awayTeamId: string | null;
};

/**
 * The tie's aggregate, written the way *this* leg is written.
 *
 * The two legs are played the other way round, so the tie's `home_score`
 * belongs to leg 2's away club. Rendering the tie's score as-is on leg 2's
 * card would print the aggregate backwards — a real hazard, because 10–3 and
 * 3–10 both look like a plausible score.
 *
 * So this reads by club rather than by side. Returns null when the aggregate
 * is not settled yet, or when the leg's clubs are not the tie's — which should
 * be impossible and is worth not guessing about.
 */
export function aggregateFor(
  leg: LegSided,
  tie: TieResult,
): { home: number; away: number; winnerTeamId: string | null } | null {
  if (tie.status !== "played") return null;
  if (tie.homeScore === null || tie.awayScore === null) return null;

  const scoreOf = (teamId: string | null): number | null =>
    teamId === null
      ? null
      : teamId === tie.homeTeamId
        ? tie.homeScore
        : teamId === tie.awayTeamId
          ? tie.awayScore
          : null;

  const home = scoreOf(leg.homeTeamId);
  const away = scoreOf(leg.awayTeamId);
  if (home === null || away === null) return null;

  return { home, away, winnerTeamId: tie.winnerTeamId };
}

/**
 * The tie a supermatch settled, seen from the supermatch's own side.
 *
 * Season 8's rule for a level two-legged tie was not away goals and not
 * penalties: the two clubs played a third match. It is a real match — it has a
 * Gameweek, a score and a place in a club's record — and the only thing that
 * separates it from any other Semi Final match is that a tie points at it.
 *
 * Without saying so, the cup reads as though the semi-final was played three
 * times.
 */
export type SettledTie = {
  id: string;
  roundLabel: string | null;
  homeName: string | null;
  awayName: string | null;
  homeScore: number | null;
  awayScore: number | null;
  winnerName: string | null;
  winnerSlug: string | null;
};

/** What a leg or a tie shows about the aggregate it belongs to. */
export type AggregateShown = {
  home: number;
  away: number;
  winnerName: string | null;
  /** The legs finished level and a supermatch decided who went through. */
  settledBySupermatch: boolean;
};

/**
 * The one sentence a reader gets about how a tie finished.
 *
 * Written here rather than in the card, because the same sentence belongs on
 * leg 2's card, on the tie's page and on the supermatch's page, and three
 * copies is how one of them ends up saying something else. The order is the
 * order somebody asks it in: what was the aggregate, why is there a third
 * match, who went through.
 */
export function aggregateSummary(a: AggregateShown): string {
  const parts = [`${a.home}–${a.away} on aggregate`];
  if (a.settledBySupermatch) parts.push("settled by a supermatch");
  if (a.winnerName) parts.push(`${a.winnerName} advance`);
  return parts.join(" · ");
}

/**
 * Does this tie still need a supermatch?
 *
 * Level after both legs, and nothing has settled it. The last two conditions
 * are what keep the offer honest: a competition playing the away-goals rule
 * resolves a level aggregate on its own, so `winnerTeamId` is already set and
 * no third match was ever played — and a tie that has one is not owed another.
 *
 * Deliberately not "the aggregate is level", which is the mistake worth naming:
 * a tie with one leg entered has an aggregate too, and it is that leg's score.
 * Both legs have to be in before a level score means anything at all.
 */
export function needsSupermatch(tie: {
  homeScore: number | null;
  awayScore: number | null;
  winnerTeamId: string | null;
  deciderMatchId: string | null;
  legsScored: number;
}): boolean {
  return (
    tie.legsScored === 2 &&
    tie.homeScore !== null &&
    tie.awayScore !== null &&
    tie.homeScore === tie.awayScore &&
    tie.winnerTeamId === null &&
    tie.deciderMatchId === null
  );
}

/**
 * Can this tie be settled?
 *
 * Only by two played legs (audit DOM-3). One played leg and one still to come
 * is half a tie, and a live leg's score is still moving — the database ignores
 * both when it adds up the aggregate (0036), and so does every check here.
 */
export function bothLegsPlayed(
  legs: readonly {
    status: string;
    home_score: number | null;
    away_score: number | null;
  }[],
): boolean {
  // The same test the trigger applies: played, with both scores in.
  return (
    legs.filter(
      (l) => l.status === "played" && l.home_score !== null && l.away_score !== null,
    ).length === 2
  );
}

/** As much of a leg as it takes to say where the supermatch should be played. */
export type LegVenue = {
  leg: number | null;
  homeTeamId: string | null;
  awayTeamId: string | null;
  gameweekId: string | null;
};

/**
 * Where and when a supermatch goes, before anybody edits it.
 *
 * Read off Season 8, which is the only evidence there is and agrees with
 * itself twice: both supermatches were played in the **second leg's Gameweek**
 * and hosted by the **second leg's host**.
 *
 *   Dream Fail Team v Mystic Spyder, GW17  →  Mystic Spyder 1–3 DFT, GW17
 *   Blaze Dominion v NR Elite,       GW17  →  NR Elite 6–4 Blaze,    GW17
 *
 * Which makes sense as a rule and not just as a coincidence: the tie is still
 * alive at the end of leg 2, so the decider is played there and then, at the
 * ground everyone is already at.
 *
 * A default, not a ruling — the admin can move it like any other fixture.
 * Null when there is no second leg to take it from.
 */
export function supermatchDefaults(legs: readonly LegVenue[]): {
  homeTeamId: string | null;
  awayTeamId: string | null;
  gameweekId: string | null;
} | null {
  const second = legs.find((l) => l.leg === 2);
  if (!second) return null;

  return {
    homeTeamId: second.homeTeamId,
    awayTeamId: second.awayTeamId,
    gameweekId: second.gameweekId,
  };
}

/**
 * Which leg of a tie carries the aggregate line.
 *
 * The second, and only once it has been played: an aggregate printed under leg
 * 1 would be that leg's own score repeated, and printed under an unplayed leg
 * 2 it would announce a result before the match.
 */
export function showsAggregate(m: Pick<TieShaped, "leg"> & { status: string }): boolean {
  return m.leg === 2 && m.status === "played";
}
