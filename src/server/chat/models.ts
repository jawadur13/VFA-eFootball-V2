import "server-only";

import { MIN_SLICE_MS } from "@/server/limits";

/**
 * The models to try, in order — cheapest first.
 *
 * Flash-Lite is the right family. The digest is about 74,000 tokens and goes
 * out with every question, so input price is the only price that matters, and
 * what the assistant needs is a large window and the discipline to read it,
 * not reasoning. Per million input tokens, measured against the price list on
 * 4 September 2026:
 *
 *     gemini-3.1-flash-lite   $0.25     ← primary
 *     gemini-3.5-flash-lite   $0.30
 *     gemini-3.6-flash        $0.75     ← last resort
 *
 * **Why this is a list at all.** A free-tier request this size is the first
 * thing shed when Google is busy, and being shed is not rare. For most of an
 * afternoon every flash-lite model returned 503 to this prompt — "currently
 * experiencing high demand" — while another answered the identical request in
 * four seconds. One model meant the assistant was simply down; a list means it
 * answers on the next one and nobody notices.
 *
 * **No preview models.** The first fallback tried here was
 * `gemini-3-flash-preview`, which worked beautifully until it stopped: its free
 * allowance is *twenty requests a day*
 * (`GenerateRequestsPerDayPerProjectPerModel-FreeTier`, value 20), spent in an
 * afternoon of testing without noticing. A fallback that lasts twenty questions
 * is not a fallback, it is a delay before the same failure.
 *
 * **No aliases either.** `gemini-flash-lite-latest` shed at exactly the moments
 * `gemini-3.5-flash-lite` did, which is the answer to whether it resolves
 * somewhere different: it does not. A fallback has to be a different pool or it
 * is only a second helping of the same refusal.
 *
 * Three is the ceiling. Each gets a share of the same thirty seconds, and below
 * about eight seconds apiece none of them has time to start.
 *
 * Both halves are overridable, because the day this list is wrong should cost an
 * environment variable and not a deploy — models also retire underneath you.
 * `gemini-2.5-flash-lite` was the first default here and the key issued the same
 * day could not use it: a 404 reading "no longer available to new users", which
 * is not what a 404 usually means. See what a key can actually reach with:
 *
 *     curl -H "x-goog-api-key: $KEY" "https://generativelanguage.googleapis.com/v1beta/models"
 */
export const MODELS: string[] = [
  process.env.GEMINI_MODEL ?? "gemini-3.1-flash-lite",
  ...(process.env.GEMINI_FALLBACK_MODELS ?? "gemini-3.5-flash-lite,gemini-3.6-flash")
    .split(",")
    .map((m) => m.trim())
    .filter((m) => m.length > 0),
];

/**
 * How long *this* model gets to start answering.
 *
 * A flat eight seconds was wrong in both directions, and the log showed it:
 * requests killed at 8,096 ms that succeeded on the identical question twenty
 * seconds later, and successful answers arriving at 36 seconds against a
 * thirty-second function budget.
 *
 * Two rules fix it. Share what is left between the models still to try, so the
 * first one cannot eat the budget — and **give the last model everything that
 * remains**, because cutting it short achieves nothing: there is no third model
 * to fall through to, so killing it converts an answer that was coming into an
 * error. A timeout is only ever worth having when there is somewhere to go.
 */
export function sliceFor(remaining: number, modelsLeft: number): number {
  if (modelsLeft <= 1) return Math.max(remaining, MIN_SLICE_MS);
  return Math.max(Math.floor(remaining / modelsLeft), MIN_SLICE_MS);
}

/**
 * A model that has just shed a request, and when it may be asked again.
 *
 * The same idea as the key cooldown and for the same reason. Without it, every
 * question during an outage pays the primary's full timeout before reaching the
 * model that will actually answer — eight seconds added to every single
 * request, to re-learn something the last request already found out.
 *
 * Module-level, so it survives between requests on a warm instance. A cold one
 * pays the timeout once and then knows.
 */
export const modelCooling = new Map<string, number>();
/*
  Five minutes, not one.

  A minute is shorter than the gap between two visitors' questions, so during an
  outage almost every request re-discovered that the primary was shedding and
  paid a full timeout to do it. Five means the first question after a failure
  pays, and the rest go straight to the model that works. It clears the moment
  the primary answers again.
*/

/** The models worth trying now — or all of them, if none is. */
export function availableModels(now = Date.now()): string[] {
  const usable = MODELS.filter((m) => (modelCooling.get(m) ?? 0) <= now);
  /*
    Everything is cooling. Try the lot anyway rather than refusing outright: a
    cooldown is a guess about the near future, and a guess is not a good enough
    reason to tell somebody no without asking.
  */
  return usable.length > 0 ? usable : MODELS;
}
