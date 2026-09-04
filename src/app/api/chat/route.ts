import { headers } from "next/headers";
import { getLeagueDigest } from "@/server/chat/digest";
import { systemPrompt, gate, refusalText, MAX_QUESTION } from "@/server/chat/prompt";
import { ask, GeminiError, type Turn } from "@/server/chat/gemini";
import { logExchange, detectLanguage } from "@/server/chat/log";
import { rateLimit, clientKey } from "@/server/rate-limit";

/**
 * The assistant's endpoint.
 *
 * **This is the second HTTP route in the whole project, and the exception needs
 * saying out loud.** `docs/05-api-design.md` §1 is explicit that there is no
 * REST API here — everything is a Server Action, and the one route is
 * `/api/keep-alive`. That rule stands. It is broken here for one reason: a
 * Server Action returns a value, and this has to return a stream. The answer is
 * written a word at a time and shown a word at a time, and there is no way to
 * do that through an action.
 *
 * Nothing else about it is exceptional. It reads, it never writes anything a
 * visitor can see, and it takes no authenticated action at all.
 *
 * Guards run cheapest-first, which is also most-likely-first: the rate limit
 * costs a map lookup, the gate a regular expression, and only what survives
 * both is worth 74,000 tokens of Gemini.
 */

/*
  Vercel Hobby stops a function at 10 seconds by default. A long answer over a
  74k-token prompt can take longer than that, and being cut off mid-sentence is
  the worst possible failure — it looks like a bug in the answer rather than a
  timeout. 30 is the Hobby ceiling. Measured: a typical answer takes about 4.6
  seconds end to end, so the ceiling is headroom rather than a limit being
  approached.
*/
export const maxDuration = 30;

/** Ten questions per address per five minutes. */
const LIMIT = 10;
const WINDOW_MS = 5 * 60 * 1000;

/**
 * A public endpoint onto a language model is a free language model for whoever
 * finds it. This is the only thing standing between the league's quota and
 * somebody's script — the prompt refuses off-topic questions, but it costs a
 * full request to do so, and a limit that refuses before the request is the
 * one that protects the bill.
 */

type Body = {
  sessionId?: unknown;
  messages?: unknown;
};

export async function POST(request: Request) {
  const started = Date.now();
  const headerList = await headers();
  const ip =
    headerList.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    headerList.get("x-real-ip") ??
    null;
  const userAgent = headerList.get("user-agent");

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return Response.json({ error: "Expected JSON." }, { status: 400 });
  }

  const sessionId =
    typeof body.sessionId === "string" && body.sessionId.length <= 64
      ? body.sessionId
      : "unknown";

  const history = parseHistory(body.messages);
  const question = history.at(-1);
  if (!question || question.role !== "user") {
    return Response.json({ error: "No question." }, { status: 400 });
  }

  // --- 1 · rate limit -------------------------------------------------------
  const limit = rateLimit(await clientKey("chat"), LIMIT, WINDOW_MS);
  if (!limit.ok) {
    await logExchange({
      sessionId,
      question: question.text,
      outcome: "rate_limited",
      ip,
      userAgent,
      language: detectLanguage(question.text),
    });
    return Response.json(
      { error: "Too many questions just now. Give it a minute." },
      { status: 429, headers: { "retry-after": String(limit.retryAfter) } },
    );
  }

  // --- 2 · length, and the handful of strings not worth paying to read ------
  const verdict = gate(question.text);
  if (!verdict.ok) {
    const text = refusalText(verdict.reason);
    await logExchange({
      sessionId,
      question: question.text.slice(0, MAX_QUESTION * 2),
      answer: text,
      outcome: "refused",
      refusalReason: verdict.reason,
      ip,
      userAgent,
      language: detectLanguage(question.text),
    });
    /*
      200, not 400. It is a refusal, not a malformed request — the visitor gets
      a sentence in the panel like any other answer, and the client has one
      code path instead of two.
    */
    return new Response(text, { headers: STREAM_HEADERS });
  }

  // --- 3 · the model --------------------------------------------------------
  try {
    const digest = await getLeagueDigest();
    /*
      The deadline counts from the top of the request, not from the model call.

      Building the digest is part of the same thirty seconds — on a cold
      function it reads a dozen tables — and a budget that started at the model
      overran live by exactly that much: an answer cut off mid-sentence at 29.8
      seconds, which reads as a broken answer rather than a timeout. Four
      seconds of the thirty are left spare for the last of the stream to reach
      the browser.
    */
    const { chunks, usage } = await ask(
      systemPrompt(digest.text),
      history,
      request.signal,
      started + (maxDuration - 4) * 1000,
    );

    let answer = "";
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for await (const chunk of chunks) {
            answer += chunk;
            controller.enqueue(encoder.encode(chunk));
          }
          controller.close();
        } catch (error) {
          /*
            The stream broke after the visitor had already seen some of the
            answer. There is nothing useful to send — the connection is the
            error — so it is closed with what arrived and the row records that
            it did not finish.
          */
          console.error("chat stream:", error);
          controller.close();
        } finally {
          /*
            Logged here rather than after the response is returned, because by
            then this handler has long since gone. `usage` resolves when the
            model's last event arrives, which is the same moment the loop above
            ends.
          */
          const reported = await usage;
          await logExchange({
            sessionId,
            question: question.text,
            answer,
            outcome: answer.length > 0 ? "answered" : "error",
            refusalReason: answer.length > 0 ? null : "empty response",
            ip,
            userAgent,
            language: detectLanguage(question.text),
            tokensIn: reported?.tokensIn ?? null,
            tokensOut: reported?.tokensOut ?? null,
            latencyMs: Date.now() - started,
            model: reported?.model ?? null,
          });
        }
      },
    });

    return new Response(stream, { headers: STREAM_HEADERS });
  } catch (error) {
    const failure = error instanceof GeminiError ? error : null;
    console.error("chat:", error);

    /*
      The reason is written to the row, not just to the console.

      "Something went wrong" covered three unrelated failures — no key, the
      model overloaded, the model retired — and telling them apart meant
      reading a server log. On a deployment whose logs live somewhere else that
      is guesswork, and it was: a live 500 could not be told from a local one
      without timing the request. The row is the copy anybody will actually
      have later, so the reason goes in it.
    */
    await logExchange({
      sessionId,
      question: question.text,
      outcome: "error",
      refusalReason: failure
        ? `${failure.reason}: ${tidy(failure.message)}`
        : String(error).slice(0, 300),
      ip,
      userAgent,
      language: detectLanguage(question.text),
      latencyMs: Date.now() - started,
    });

    const { status, text } = visitorFacing(failure);
    return Response.json({ error: text }, { status });
  }
}

/**
 * Google's error body, as one readable line.
 *
 * It arrives as a pretty-printed JSON envelope, so the log showed four lines of
 * braces before the sentence that mattered. The sentence is the whole of what
 * anybody reads it for.
 */
function tidy(message: string): string {
  const sentence = message.match(/"message"\s*:\s*"([^"]+)"/)?.[1];
  return (sentence ?? message).replace(/\s+/g, " ").trim().slice(0, 300);
}

/**
 * What the person in the panel is told.
 *
 * Different words for different failures, because "try again" is bad advice
 * when the key is missing and good advice when the model is momentarily busy —
 * and somebody who follows bad advice four times concludes the thing is broken
 * rather than that it is not switched on.
 *
 * None of these name the model, the provider or the environment variable. That
 * belongs in the log, which an admin reads; a visitor asking who won Season 3
 * is owed a sentence, not a diagnosis.
 */
function visitorFacing(failure: GeminiError | null): { status: number; text: string } {
  switch (failure?.reason) {
    case "rate_limited":
      return { status: 429, text: "The assistant is busy. Try again in a minute." };
    case "overloaded":
      return { status: 503, text: "The assistant is very busy right now. Try again in a moment." };
    case "not_configured":
    case "model_gone":
      /*
        Both are the site's fault and neither is fixed by trying again, so the
        message does not suggest it. They stay one sentence to the visitor and
        are told apart in the log.
      */
      return { status: 500, text: "The assistant is not available at the moment." };
    default:
      return { status: 500, text: "Something went wrong. Try again." };
  }
}

const STREAM_HEADERS = {
  "content-type": "text/plain; charset=utf-8",
  // Nothing about an answer is reusable — the next question is different, and
  // a proxy holding one visitor's answer for another is not a cache, it is a
  // bug with a hit rate.
  "cache-control": "no-store",
  // Some proxies buffer a response until it is complete, which is exactly what
  // streaming exists to avoid.
  "x-accel-buffering": "no",
};

/**
 * The conversation so far, trimmed to what is worth sending.
 *
 * Only the last few turns. The panel's thread can grow all afternoon, and every
 * turn of it is paid for on every question — while the answer to "and what
 * about their away record?" needs the question before it and nothing from an
 * hour ago.
 */
function parseHistory(input: unknown): Turn[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter(
      (item): item is { role: string; text: string } =>
        typeof item === "object" &&
        item !== null &&
        (("role" in item && item.role === "user") || item.role === "model") &&
        "text" in item &&
        typeof item.text === "string",
    )
    .map((item) => ({
      role: item.role as "user" | "model",
      // A model turn is our own text coming back; capping it keeps a long
      // answer from crowding out the turns that matter.
      text: item.text.slice(0, 4000),
    }))
    .slice(-8);
}
