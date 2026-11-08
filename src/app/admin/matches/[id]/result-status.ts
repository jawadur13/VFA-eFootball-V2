/**
 * The honest result save (spec A4), as pure decisions the form asks.
 *
 * Saving two scores while the status still says "Scheduled" used to toast
 * "Result saved." over a match that did not count. Now the form moves the
 * status to Played the moment both scores are in, and the toast says what was
 * actually stored.
 */

/** A score box's text, as a whole number of goals, or null when it is not one. */
export function scoreValue(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  return Number(trimmed);
}

/**
 * The status the form should show after a score was typed, and whether the
 * form (not the admin) chose it.
 *
 * Only a still-Scheduled match with both scores filled moves, and only when
 * the admin has not picked a status by hand: once they have, their choice is
 * the answer, even if it is "Scheduled". A status the form moved to Played
 * moves back to Scheduled if a score is then cleared or made invalid, since
 * the reason for the move has gone.
 */
export function statusAfterScoreEdit({
  status,
  home,
  away,
  chosenByHand,
  autoPlayed = false,
}: {
  status: string;
  home: string;
  away: string;
  chosenByHand: boolean;
  /** The form moved the status to Played on an earlier edit. */
  autoPlayed?: boolean;
}): { status: string; autoPlayed: boolean } {
  const complete = scoreValue(home) !== null && scoreValue(away) !== null;
  if (autoPlayed && status === "played") {
    return complete
      ? { status, autoPlayed: true }
      : { status: "scheduled", autoPlayed: false };
  }
  if (chosenByHand || status !== "scheduled") return { status, autoPlayed: false };
  return complete
    ? { status: "played", autoPlayed: true }
    : { status, autoPlayed: false };
}

/** The success toast, naming the outcome that was saved. */
export function savedMessage(status: string): string {
  switch (status) {
    case "played":
      return "Result saved.";
    case "scheduled":
      return "Scores saved; the match is still scheduled and doesn't count yet.";
    case "live":
      return "Saved; the match is live and doesn't count yet.";
    case "postponed":
      return "Saved; the match is postponed and doesn't count.";
    case "bye":
      return "Saved as a bye.";
    default:
      return "Saved.";
  }
}
