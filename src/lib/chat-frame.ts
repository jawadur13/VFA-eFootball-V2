/**
 * How a chat answer ends, on the wire.
 *
 * The response body is the answer as plain UTF-8 text, streamed as it is
 * written, followed by exactly one control frame:
 *
 *     <answer text>\u0000{"type":"end","outcome":"answered","sig":"…"}
 *
 * `outcome` is what happened:
 *   - `answered` — the model finished cleanly;
 *   - `partial`  — some text arrived but the answer did not finish (the stream
 *     stalled past the deadline, the model stopped for length or safety, or the
 *     upstream broke mid-answer);
 *   - `refused`  — the assistant declined to answer (the gate, or the model's
 *     own safety stop before writing anything);
 *   - `error`    — nothing usable came back.
 *
 * `sig` is the HMAC of the answer text (`src/server/chat/history.ts`), present
 * whenever there is text. The browser stores it with the turn and sends it back
 * with the next question, so the server can tell its own past answers from text
 * a visitor typed into the history.
 *
 * NUL is the separator because no answer contains one: the server removes it
 * from model text before sending (`clean`). A body with no frame at all is a
 * stream that was cut off before the server could finish it.
 *
 * Shared by the route and the widget, so it holds nothing secret.
 */

export const FRAME_MARK = "\u0000";

export type Outcome = "answered" | "partial" | "refused" | "error";

const OUTCOMES: ReadonlySet<string> = new Set(["answered", "partial", "refused", "error"]);

export type EndFrame = { type: "end"; outcome: Outcome; sig?: string };

export function endFrame({ outcome, sig }: { outcome: Outcome; sig?: string }): string {
  const frame: EndFrame = sig ? { type: "end", outcome, sig } : { type: "end", outcome };
  return FRAME_MARK + JSON.stringify(frame);
}

/** Model text with any NUL removed, so it can never be mistaken for a frame. */
export function clean(text: string): string {
  return text.includes(FRAME_MARK) ? text.split(FRAME_MARK).join("") : text;
}

/**
 * The visible answer so far, and the end frame once it has fully arrived.
 *
 * Everything after the mark is hidden from the moment the mark is seen, so a
 * frame that arrives in two network chunks is never painted as text.
 */
export function splitFrame(body: string): { text: string; end: EndFrame | null } {
  const at = body.indexOf(FRAME_MARK);
  if (at === -1) return { text: body, end: null };
  return { text: body.slice(0, at), end: parseEnd(body.slice(at + 1)) };
}

function parseEnd(raw: string): EndFrame | null {
  try {
    const value = JSON.parse(raw) as Partial<EndFrame> | null;
    if (!value || value.type !== "end" || typeof value.outcome !== "string") return null;
    if (!OUTCOMES.has(value.outcome)) return null;
    return typeof value.sig === "string"
      ? { type: "end", outcome: value.outcome, sig: value.sig }
      : { type: "end", outcome: value.outcome };
  } catch {
    return null;
  }
}
