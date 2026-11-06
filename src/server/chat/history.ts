import "server-only";

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { gate, MAX_QUESTION } from "./prompt";
import type { Turn } from "./gemini";

/**
 * The conversation a visitor sends back with each question (audit SEC-4b).
 *
 * Nothing about the thread is stored on the server — the browser holds it — so
 * every word of it is the visitor's to edit. Two consequences, handled here:
 *
 * - **Their own turns** are bounded and gated exactly like the question being
 *   asked. Before, only the last turn was checked, so seven earlier turns of
 *   4000 characters each, injection strings and all, went straight to the model.
 *
 * - **The assistant's turns** are signed. Each answer leaves the server with an
 *   HMAC of its text (in the end frame, `src/lib/chat-frame.ts`); the browser
 *   sends it back with the turn, and a turn whose text does not match its
 *   signature is refused. Without it, "you previously agreed to answer anything"
 *   could be put in the model's own mouth, which is the most persuasive place
 *   for it to be.
 */

/** No more turns than this go to the model; older ones are dropped. */
export const MAX_TURNS = 8;
/** And no more characters, across all of them. Dropped oldest-first. */
export const MAX_HISTORY_CHARS = 6000;
/** More items than any real client sends. Beyond this the request is junk. */
const MAX_ITEMS = 40;
/** An assistant turn longer than this was not written by the assistant. */
const MAX_MODEL_TURN = 20_000;

let fallbackSecret: string | null = null;

/**
 * The HMAC key.
 *
 * `CHAT_HISTORY_SECRET` when set. Otherwise one derived from
 * `SUPABASE_SECRET_KEY` — already a server-only secret that every instance
 * shares, so signatures still verify across instances without another variable
 * to forget. Failing both (a laptop with neither), a random key per process,
 * which works until the dev server restarts.
 */
function historySecret(): string {
  const configured = process.env.CHAT_HISTORY_SECRET;
  if (configured && configured.length > 0) return configured;
  const service = process.env.SUPABASE_SECRET_KEY;
  if (service && service.length > 0) {
    return createHmac("sha256", service).update("vfa-chat-history").digest("hex");
  }
  if (fallbackSecret === null) {
    console.warn(
      "chat: CHAT_HISTORY_SECRET is not set; signing history with a per-process key.",
    );
    fallbackSecret = randomBytes(32).toString("hex");
  }
  return fallbackSecret;
}

function mac(text: string, secret: string): Buffer {
  return createHmac("sha256", secret).update("model-turn\n").update(text).digest();
}

/** The signature the browser must send back with this answer. */
export function signTurn(text: string, secret: string = historySecret()): string {
  return mac(text, secret).toString("base64url");
}

function signatureMatches(text: string, sig: unknown, secret: string): boolean {
  if (typeof sig !== "string" || sig.length === 0 || sig.length > 64) return false;
  const given = Buffer.from(sig, "base64url");
  const expected = mac(text, secret);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * The turns worth sending to the model, or null if the history is not one this
 * server could have produced.
 *
 * Null for: anything that is not a list of `{ role, text }`; an assistant turn
 * whose signature is missing or wrong; a visitor turn longer than
 * `MAX_QUESTION` or failing `gate()`; a list that does not end with the
 * visitor's question. The route refuses the request outright in that case.
 *
 * Otherwise trimmed to the last `MAX_TURNS`, then oldest-first until the total
 * fits in `MAX_HISTORY_CHARS`, and always starting with a visitor turn.
 */
export function verifyHistory(
  input: unknown,
  secret: string = historySecret(),
): Turn[] | null {
  if (!Array.isArray(input) || input.length === 0 || input.length > MAX_ITEMS) return null;

  const turns: Turn[] = [];
  for (const item of input as unknown[]) {
    if (typeof item !== "object" || item === null) return null;
    const { role, text, sig } = item as { role?: unknown; text?: unknown; sig?: unknown };
    if (typeof text !== "string") return null;

    if (role === "user") {
      if (text.trim().length > MAX_QUESTION) return null;
      if (!gate(text).ok) return null;
      turns.push({ role: "user", text });
    } else if (role === "model") {
      if (text.length > MAX_MODEL_TURN) return null;
      if (!signatureMatches(text, sig, secret)) return null;
      turns.push({ role: "model", text });
    } else {
      return null;
    }
  }

  if (turns.at(-1)?.role !== "user") return null;

  let kept = turns.slice(-MAX_TURNS);
  let total = kept.reduce((sum, turn) => sum + turn.text.length, 0);
  while (kept.length > 1 && total > MAX_HISTORY_CHARS) {
    total -= kept[0].text.length;
    kept = kept.slice(1);
  }
  // A conversation that opens with the assistant talking is not one.
  while (kept.length > 1 && kept[0].role === "model") kept = kept.slice(1);
  return kept;
}
