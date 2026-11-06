import "server-only";

import { serviceClient } from "@/server/db";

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
 * The IP is here because a rate limit that resets on every deploy needs
 * something to look back at when a pattern of abuse has to be recognised after
 * the fact. It is cleared after 150 days by `redactOldIps` below. The question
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
      refusal_reason: exchange.refusalReason ?? null,
      ip: exchange.ip ?? null,
      user_agent: exchange.userAgent ?? null,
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
    .update({ ip: null })
    .lt("created_at", cutoff)
    .not("ip", "is", null)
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
