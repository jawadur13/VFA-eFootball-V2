import "server-only";

import { after } from "next/server";
import { serviceClient } from "@/server/db";
import { hashAddress, truncateUserAgent } from "./privacy";
import { isReasonCode } from "./outcome";

/**
 * What people asked, and what they were told.
 *
 * One row per exchange, written after the answer has finished streaming — so
 * the visitor never waits on the database, and a database that is down costs
 * nobody an answer.
 *
 * **Why keep it at all.** Two reasons, and the second is the better one. The
 * obvious one is knowing what the league wants to know, which is how the site
 * gets better. The other is refusals: every question the assistant turned down
 * is either somebody asking something perfectly reasonable that a
 * too-suspicious prompt refused — a bug, and one that is otherwise completely
 * invisible — or somebody testing what it will do. Both are worth seeing, and
 * neither shows up anywhere else.
 *
 * The address is kept only as a salted hash (`ip_hash`, migration 0046): enough
 * to recognise a pattern of abuse after the fact, not enough to say who. Rows
 * written before that migration still carry a raw `ip`; both are cleared after
 * 150 days by `redactOldIps` below. The question
 * and the answer stay, because those are the part that says how the league uses
 * this, and they say nothing about who asked.
 */

/**
 * `partial` (migration 0045) is an answer that stopped before it finished; the
 * reason is in `refusalReason`. `rate_limited` is no longer written (a refusal
 * is not logged, audit SEC-4a) but older rows still carry it.
 */
export type Outcome = "answered" | "partial" | "refused" | "rate_limited" | "error";

export type Exchange = {
  sessionId: string;
  question: string;
  answer?: string | null;
  outcome: Outcome;
  /** Required when the outcome is `refused` — the database enforces it too. */
  refusalReason?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  language?: string | null;
  tokensIn?: number | null;
  tokensOut?: number | null;
  latencyMs?: number | null;
  model?: string | null;
};

/**
 * Write one exchange. Never throws.
 *
 * A visitor who has just been given a correct answer must not see it collapse
 * because the log write failed — the answer is the product, the log is
 * bookkeeping, and they do not get to fail together. A failure goes to the
 * server console and nowhere else.
 */
export async function logExchange(exchange: Exchange): Promise<void> {
  try {
    const supabase = serviceClient();
    const { error } = await supabase.from("chat_messages").insert({
      session_id: exchange.sessionId,
      question: exchange.question,
      answer: exchange.answer ?? null,
      outcome: exchange.outcome,
      // A fixed list of codes (see outcome.ts); anything else is not stored.
      refusal_reason:
        exchange.refusalReason == null
          ? null
          : isReasonCode(exchange.refusalReason)
            ? exchange.refusalReason
            : "internal_error",
      ip: null,
      ip_hash: hashAddress(exchange.ip),
      user_agent: truncateUserAgent(exchange.userAgent),
      language: exchange.language ?? null,
      tokens_in: exchange.tokensIn ?? null,
      tokens_out: exchange.tokensOut ?? null,
      latency_ms: exchange.latencyMs ?? null,
      model: exchange.model ?? null,
    });
    if (error) console.error("chat log:", error.message);
  } catch (error) {
    console.error("chat log:", error);
  }
}

/**
 * Write the row after the response has ended, whichever way it ended.
 *
 * Returns a function to call, once, with the finished exchange (or null if
 * there is nothing to write). `after()` is registered immediately, while the
 * request is still in scope; its callback waits for that call. So the row for a
 * timeout, a Stop or a dropped connection is written even though the response
 * stream that produced it is long gone (U18 review). Never throws: if `after`
 * cannot be used (outside a request), the row is written directly.
 */
export function deferExchange(
  schedule: (callback: () => Promise<void>) => void = after,
): (exchange: Exchange | null) => void {
  let resolve!: (exchange: Exchange | null) => void;
  const finished = new Promise<Exchange | null>((r) => {
    resolve = r;
  });
  let done = false;
  const settleRow = (exchange: Exchange | null) => {
    if (done) return;
    done = true;
    resolve(exchange);
  };

  try {
    schedule(async () => {
      const exchange = await finished;
      if (exchange) await logExchange(exchange);
    });
  } catch (error) {
    console.error("chat log: could not defer, writing now:", error);
    return (exchange) => {
      if (done) return;
      done = true;
      if (exchange) void logExchange(exchange);
    };
  }
  return settleRow;
}

/** 150 days, then the address goes. */
export const IP_RETENTION_DAYS = 150;

/**
 * Clear the IP from anything older than the retention window.
 *
 * Run daily by the keep-alive cron, which is already visiting the database at
 * six in the morning for its own reasons and may as well do something useful
 * while it is there. A separate schedule would be a second thing to notice had
 * stopped running.
 *
 * The row survives; only the address is removed. Nothing else about an old
 * exchange is worth less than a new one.
 */
export async function redactOldIps(): Promise<number> {
  const supabase = serviceClient();
  const cutoff = new Date(
    Date.now() - IP_RETENTION_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString();

  const { data, error } = await supabase
    .from("chat_messages")
    .update({ ip: null, ip_hash: null })
    .lt("created_at", cutoff)
    .or("ip.not.is.null,ip_hash.not.is.null")
    .select("id");

  if (error) throw new Error(error.message);
  return data?.length ?? 0;
}

/**
 * Which language the question was written in.
 *
 * Bengali has its own Unicode block, so one range test settles the only
 * distinction this site actually has. Anything else is recorded as `en`, which
 * is not a claim that it *is* English — only that it is not Bangla, which is
 * the whole of what the answer to "how many people ask in Bangla" needs.
 *
 * The model does its own, better, detection when it decides what to answer in.
 * This is for counting.
 */
export function detectLanguage(question: string): "bn" | "en" {
  return /[ঀ-৿]/.test(question) ? "bn" : "en";
}
