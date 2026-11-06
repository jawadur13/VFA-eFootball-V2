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

export type Settled = {
  outcome: Outcome;
  /** For `refusal_reason`. Null only for a clean answer. */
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
      ? { outcome: "partial", reason: "cut off: stopped by the visitor", extraText: null }
      : { outcome: "error", reason: "stopped by the visitor before any text", extraText: null };
  }

  if (broke) {
    const why = `stream error: ${String(broke instanceof Error ? broke.message : broke).slice(0, 200)}`;
    return hasText
      ? { outcome: "partial", reason: `cut off: ${why}`, extraText: null }
      : { outcome: "error", reason: why, extraText: null };
  }

  const stop = end?.stop ?? "no_finish";
  if (end && end.stop === null && hasText) {
    return { outcome: "answered", reason: null, extraText: null };
  }

  const why = [
    stop,
    end?.finishReason ? `(${end.finishReason})` : null,
    end?.detail ? `— ${end.detail}` : null,
  ]
    .filter(Boolean)
    .join(" ");

  if (hasText) return { outcome: "partial", reason: `cut off: ${why}`, extraText: null };
  if (stop === "safety") {
    return { outcome: "refused", reason: `safety: ${why}`, extraText: SAFETY_REFUSAL };
  }
  return { outcome: "error", reason: `empty response: ${why}`, extraText: null };
}
