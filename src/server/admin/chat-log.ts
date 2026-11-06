import "server-only";

import { authedClient } from "@/server/db";
import { likePattern } from "@/lib/list-params";

/**
 * Reading what the assistant was asked.
 *
 * The route writes these rows with the service key; this reads them back as the
 * signed-in admin, so RLS decides who may see them rather than this file — the
 * table's policy asks for `chat.read` and so does the page.
 *
 * There is no write path here at all, deliberately. Nothing an admin does
 * should be able to edit what a visitor typed: the value of a log is that it
 * says what happened, and a log somebody can tidy up says whatever the tidier
 * preferred. The one change ever made to these rows is the automatic clearing
 * of the IP at 150 days, and that is done by the cron, not by a person.
 */

export type ChatRow = {
  id: string;
  sessionId: string;
  question: string;
  answer: string | null;
  outcome: string;
  refusalReason: string | null;
  ip: string | null;
  /** Salted hash; the only address-like value new rows carry. */
  ipHash: string | null;
  language: string | null;
  tokensIn: number | null;
  tokensOut: number | null;
  latencyMs: number | null;
  model: string | null;
  createdAt: string;
};

export type ChatQuery = {
  q?: string;
  outcome?: string;
  page: number;
};

export const PER_PAGE = 50;

export async function listChatLog(query: ChatQuery): Promise<{
  rows: ChatRow[];
  hasMore: boolean;
}> {
  const supabase = await authedClient();

  let request = supabase
    .from("chat_messages")
    .select(
      "id, session_id, question, answer, outcome, refusal_reason, ip, ip_hash, language, tokens_in, tokens_out, latency_ms, model, created_at",
    )
    .order("created_at", { ascending: false });

  if (query.outcome) request = request.eq("outcome", query.outcome);

  const q = (query.q ?? "").trim();
  if (q) {
    const pattern = likePattern(q);
    request = request.or(
      [`question.ilike.${pattern}`, `answer.ilike.${pattern}`].join(","),
    );
  }

  // One more than a page, so "is there another" needs no count query.
  const offset = (query.page - 1) * PER_PAGE;
  const { data } = await request.range(offset, offset + PER_PAGE);

  const rows = (data ?? []).map(
    (row): ChatRow => ({
      id: row.id,
      sessionId: row.session_id,
      question: row.question,
      answer: row.answer,
      outcome: row.outcome,
      refusalReason: row.refusal_reason,
      ip: row.ip,
      ipHash: row.ip_hash,
      language: row.language,
      tokensIn: row.tokens_in,
      tokensOut: row.tokens_out,
      latencyMs: row.latency_ms,
      model: row.model,
      createdAt: row.created_at,
    }),
  );

  return { rows: rows.slice(0, PER_PAGE), hasMore: rows.length > PER_PAGE };
}

export type ChatSummary = {
  total: number;
  answered: number;
  refused: number;
  rateLimited: number;
  errored: number;
  bangla: number;
  /** Rough, from the rows that reported it. Milliseconds. */
  medianLatency: number | null;
};

/**
 * The numbers above the list.
 *
 * Counted from the last thousand rows rather than the whole table, because the
 * questions worth reacting to are recent ones — a refusal rate from eighteen
 * months ago describes a prompt that has since been rewritten twice.
 */
const SUMMARY_WINDOW = 1000;

export async function chatSummary(): Promise<ChatSummary> {
  const supabase = await authedClient();

  const { data } = await supabase
    .from("chat_messages")
    .select("outcome, language, latency_ms")
    .order("created_at", { ascending: false })
    .limit(SUMMARY_WINDOW);

  const rows = data ?? [];
  const latencies = rows
    .map((row) => row.latency_ms)
    .filter((ms): ms is number => typeof ms === "number")
    .sort((a, b) => a - b);

  return {
    total: rows.length,
    answered: rows.filter((row) => row.outcome === "answered").length,
    refused: rows.filter((row) => row.outcome === "refused").length,
    rateLimited: rows.filter((row) => row.outcome === "rate_limited").length,
    errored: rows.filter((row) => row.outcome === "error").length,
    bangla: rows.filter((row) => row.language === "bn").length,
    medianLatency:
      latencies.length > 0 ? latencies[Math.floor(latencies.length / 2)] : null,
  };
}
