import "server-only";

import type { Outcome } from "@/lib/chat-frame";
import type { StreamEnd } from "./gemini";

/**
 * What an answer counts as, once its stream has ended (audit CHAT-2).
 *
 * One decision for both readers: the visitor's panel (through the end frame)
 * and the admin's log (through `outcome` and `refusal_reason`). Before, the log
 * said `answered` for anything with text in it, including an answer that
 * stopped mid-sentence because the model ran out of tokens or went quiet.
 */

/**
 * Shown when the model's own content rules stopped it before it wrote a word.
 * A plain sentence that names no provider, like every other visitor message.
 */
export const SAFETY_REFUSAL = "I can't help with that one. Ask me something else about the VFA.";

const STOPS = [
  "timeout",
  "aborted",
  "length",
  "safety",
  "upstream_error",
  "other",
  "no_finish",
] as const;

/**
 * Every value `refusal_reason` may hold (audit SEC-11).
 *
 * A fixed list, never free text. The column used to take `String(error)`,
 * which carried request URLs — and with them the API key — into a table an
 * admin reads. Detail for diagnosis goes to the server console, redacted,
 * not to the row.
 */
export const REASON_CODES: readonly string[] = [
  // gate refusals (before the model)
  "empty",
  "too_long",
  "injection",
  // the model's own content rules stopped it before a word
  "safety",
  // the visitor pressed Stop, or left, before any text
  "visitor_stopped",
  "stream_error",
  // an answer that stopped part way
  ...STOPS.map((s) => `cut_off:${s}`),
  "cut_off:visitor_stopped",
  "cut_off:stream_error",
  // nothing came back at all
  ...STOPS.map((s) => `empty:${s}`),
  // the request failed before any stream (see GeminiError.reason)
  "model:not_configured",
  "model:overloaded",
  "model:rate_limited",
  "model:model_gone",
  "model:upstream",
  "internal_error",
];

export function isReasonCode(value: string): boolean {
  return REASON_CODES.includes(value);
}

export type Settled = {
  outcome: Outcome;
  /** For `refusal_reason`: one of REASON_CODES. Null only for a clean answer. */
  reason: string | null;
  /** Text to send when the model wrote none of its own. */
  extraText: string | null;
};

export function settle(
  answer: string,
  end: StreamEnd | null,
  { aborted, broke }: { aborted: boolean; broke: unknown },
): Settled {
  const hasText = answer.trim().length > 0;

  if (aborted || end?.stop === "aborted") {
    return hasText
      ? { outcome: "partial", reason: "cut_off:visitor_stopped", extraText: null }
      : { outcome: "error", reason: "visitor_stopped", extraText: null };
  }

  if (broke) {
    return hasText
      ? { outcome: "partial", reason: "cut_off:stream_error", extraText: null }
      : { outcome: "error", reason: "stream_error", extraText: null };
  }

  const stop = end?.stop ?? "no_finish";
  if (end && end.stop === null && hasText) {
    return { outcome: "answered", reason: null, extraText: null };
  }

  if (hasText) return { outcome: "partial", reason: `cut_off:${stop}`, extraText: null };
  if (stop === "safety") {
    return { outcome: "refused", reason: "safety", extraText: SAFETY_REFUSAL };
  }
  return { outcome: "error", reason: `empty:${stop}`, extraText: null };
}
