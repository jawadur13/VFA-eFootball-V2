import type { Outcome } from "./chat-frame";

/** One bubble in the assistant panel. */
export type ThreadMessage = {
  role: "user" | "model";
  text: string;
  /** Set on a model turn that failed, so it can be shown differently. */
  failed?: boolean;
  /** How the server said the answer ended (`src/lib/chat-frame.ts`). */
  outcome?: Outcome;
  /** Set when the visitor pressed Stop on this answer. */
  stopped?: boolean;
  /** The server's signature for this answer; sent back with it next time. */
  sig?: string;
};

export type SentTurn = { role: "user" | "model"; text: string; sig?: string };

/** Exchanges sent back with a question. The server keeps eight turns at most. */
const MAX_EXCHANGES = 4;

/**
 * The thread as the server should see it, ending with the new question.
 *
 * Only exchanges the server answered and signed go back. A failed bubble, a
 * refusal, or an answer the visitor stopped before it was signed is dropped
 * together with the question that produced it — sending a failure back as the
 * assistant's own words was how an error message ended up in the model's
 * context (audit CHAT-2), and a refused question would only be refused again.
 */
export function historyToSend(thread: ThreadMessage[], question: string): SentTurn[] {
  const exchanges: SentTurn[][] = [];
  for (let i = 0; i + 1 < thread.length; i++) {
    const asked = thread[i];
    const answer = thread[i + 1];
    if (asked.role !== "user" || answer.role !== "model") continue;
    i += 1;
    if (answer.failed || !answer.sig) continue;
    if (answer.outcome === "refused" || answer.outcome === "error") continue;
    exchanges.push([
      { role: "user", text: asked.text },
      { role: "model", text: answer.text, sig: answer.sig },
    ]);
  }
  return [...exchanges.slice(-MAX_EXCHANGES).flat(), { role: "user", text: question }];
}
