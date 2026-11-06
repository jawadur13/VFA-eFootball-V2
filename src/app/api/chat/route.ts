import { headers } from "next/headers";
import { getLeagueDigest } from "@/server/chat/digest";
import { systemPrompt, gate, refusalText, MAX_QUESTION } from "@/server/chat/prompt";
import { ask, GeminiError } from "@/server/chat/gemini";
import { signTurn, verifyHistory } from "@/server/chat/history";
import { clean, endFrame } from "@/lib/chat-frame";
import { settle } from "@/server/chat/outcome";
import { deferExchange, detectLanguage } from "@/server/chat/log";
import { rateLimitShared, clientAddress } from "@/server/rate-limit";
import { siteOrigins, originAllowed } from "@/server/chat/origin";
import { leagueToday } from "@/lib/league-time";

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
 * Guards run cheapest-first, which is also most-likely-first: the origin is a
 * string comparison, the rate limit one database round trip, the gate a regular
 * expression, the daily cap another round trip, and only what survives all of
 * them is worth 74,000 tokens of Gemini.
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
 * Questions per league day, from everybody together.
 *
 * The per-address limit stops one visitor; this stops a thousand of them, or
 * one with a thousand addresses. 2000 is several times the busiest real day,
 * and still a bill nobody would be surprised by. Overridable with
 * `CHAT_DAILY_CAP` because the day it is too low should cost an environment
 * variable, not a deploy.
 */
function dailyCap(): number {
  const configured = Number(process.env.CHAT_DAILY_CAP);
  return Number.isInteger(configured) && configured > 0 ? configured : 2000;
}
const DAY_MS = 24 * 60 * 60 * 1000;

/** Comfortably more than a question and eight turns of history. */
const MAX_BODY_BYTES = 64 * 1024;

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

  // --- 0 · only the site's own pages may ask ---------------------------------
  if (!originAllowed(headerList.get("origin"), siteOrigins())) {
    return Response.json(
      { error: "The assistant only answers questions asked on the VFA site." },
      { status: 403 },
    );
  }

  const ip = clientAddress(headerList);
  const userAgent = headerList.get("user-agent");

  /*
    A real request is a question and a few turns of history — a few kilobytes.
    The limit is checked before the body is parsed, so a megabyte of JSON is
    refused without being read into memory first.
  */
  const declared = Number(headerList.get("content-length") ?? "0");
  if (declared > MAX_BODY_BYTES) {
    return Response.json({ error: "That message is too long." }, { status: 413 });
  }

  let body: Body;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) {
      return Response.json({ error: "That message is too long." }, { status: 413 });
    }
    body = JSON.parse(raw) as Body;
  } catch {
    return Response.json({ error: "Expected JSON." }, { status: 400 });
  }

  const sessionId =
    typeof body.sessionId === "string" && body.sessionId.length <= 64 ? body.sessionId : "unknown";

  const question = lastQuestion(body.messages);
  if (!question) {
    return Response.json({ error: "No question." }, { status: 400 });
  }

  // --- 1 · rate limit -------------------------------------------------------
  /*
    Shared across instances (migration 0044), and **not logged**. Writing a row
    for every refusal meant a script ignoring the 429 filled the database for
    free, which is the opposite of what a rate limit is for (audit SEC-4a).
  */
  const limit = await rateLimitShared(`chat:${ip ?? "unknown"}`, LIMIT, WINDOW_MS);
  if (!limit.ok) {
    return Response.json(
      { error: "Too many questions just now. Give it a minute." },
      { status: 429, headers: { "retry-after": String(limit.retryAfter) } },
    );
  }

  // --- 2 · length, and the handful of strings not worth paying to read ------
  const verdict = gate(question.text);
  if (!verdict.ok) {
    const text = refusalText(verdict.reason);
    deferExchange()({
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
    return new Response(text + endFrame({ outcome: "refused", sig: signTurn(text) }), {
      headers: STREAM_HEADERS,
    });
  }

  // --- 2b · every earlier turn, and the assistant's own words ---------------
  /*
    The question passed the gate; now the rest of the thread has to. Every
    visitor turn is bounded and gated the same way, and every assistant turn
    must carry the signature this server gave it (audit SEC-4b). A thread that
    fails is not one this site produced — a forged turn or a hand-built request
    — so it is refused whole rather than quietly repaired. 409, which the widget
    answers by asking the question again on its own: a signing key that changed
    under a long-open tab costs the visitor nothing. Not logged, for the
    same reason a 429 is not.
  */
  const history = verifyHistory(body.messages);
  if (!history) {
    return Response.json(
      { error: "That conversation could not be continued. Start a new one." },
      { status: 409 },
    );
  }

  // --- 3 · the day's allowance, for everybody together -----------------------
  /*
    After the gate, so a refused question does not spend the day's allowance:
    this counts only what is about to reach the model. Not logged either.
  */
  const day = await rateLimitShared(`chat:global:${leagueToday()}`, dailyCap(), DAY_MS);
  if (!day.ok) {
    return Response.json(
      { error: "The assistant has answered all it can for today. Try again tomorrow." },
      { status: 429, headers: { "retry-after": String(day.retryAfter) } },
    );
  }

  // --- 4 · the model --------------------------------------------------------
  /*
    The row is written by `after()`, registered here while the request is
    still in scope and fed from the stream when it ends. A stream that is
    cancelled, times out or drops would otherwise take its own log write down
    with it (U18 review).
  */
  const logLater = deferExchange();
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
    /*
      One signal for "stop reading the model": the visitor's request going away,
      or the response stream being cancelled under us (the Stop button, a
      closed tab). Either way the reader is cancelled at once rather than left
      to run on against the deadline, and the row still gets written.
    */
    const stopReading = new AbortController();
    const onGone = () => stopReading.abort();
    request.signal.addEventListener("abort", onGone, { once: true });

    const { chunks, end } = await ask(
      systemPrompt(digest.text),
      history,
      stopReading.signal,
      started + (maxDuration - 4) * 1000,
    );

    const encoder = new TextEncoder();
    /*
      Guarded, because the stream can be closed from the other side at any
      moment — and enqueue() or close() on a cancelled stream throws, which in
      the old code skipped straight past the log write.
    */
    let closed = false;
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let row: Parameters<typeof logLater>[0] = null;
        try {
          const send = (text: string) => {
            if (closed || text.length === 0) return;
            try {
              controller.enqueue(encoder.encode(text));
            } catch {
              closed = true;
            }
          };

          let answer = "";
          let broke: unknown = null;
          try {
            for await (const chunk of chunks) {
              const text = clean(chunk);
              answer += text;
              send(text);
            }
          } catch (error) {
            // The upstream broke mid-answer. What arrived stays; the frame and
            // the row say it did not finish.
            console.error("chat stream:", error);
            broke = error;
          }

          /*
          `end` settles in the reader's own `finally`, which has run by now
          whichever way the loop above ended — finished, timed out, cancelled
          or thrown.
        */
          const ending = await end.catch(() => null);
          const verdict = settle(answer, ending, {
            aborted: stopReading.signal.aborted,
            broke,
          });

          // The row keeps only the code; the detail for diagnosis stays in the console.
          if (verdict.reason) {
            console.warn(
              "chat end:",
              verdict.reason,
              ending?.finishReason ?? "-",
              ending?.detail ?? "-",
            );
          }

          if (verdict.extraText) {
            answer = verdict.extraText;
            send(answer);
          }
          send(
            endFrame({
              outcome: verdict.outcome,
              sig: answer.trim().length > 0 ? signTurn(answer) : undefined,
            }),
          );
          if (!closed) {
            closed = true;
            try {
              controller.close();
            } catch {
              // Already closed from the other side.
            }
          }
          request.signal.removeEventListener("abort", onGone);

          /*
          Logged here rather than after the response is returned, because by
          then this handler has long since gone — and logged on every path,
          including a stall, a Stop and a dropped connection, which are exactly
          the rows worth having (audit CHAT-1).
        */
          const reported = ending?.usage ?? null;
          row = {
            sessionId,
            question: question.text,
            answer: answer.length > 0 ? answer : null,
            outcome: verdict.outcome,
            refusalReason: verdict.reason,
            ip,
            userAgent,
            language: detectLanguage(question.text),
            tokensIn: reported?.tokensIn ?? null,
            tokensOut: reported?.tokensOut ?? null,
            latencyMs: Date.now() - started,
            model: reported?.model ?? null,
          };
        } finally {
          logLater(row);
        }
      },
      cancel() {
        closed = true;
        stopReading.abort();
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
    logLater({
      sessionId,
      question: question.text,
      outcome: "error",
      // A code, never the message: that goes to the console above, scrubbed of
      // keys by GeminiError itself (audit SEC-11).
      refusalReason: failure ? `model:${failure.reason}` : "internal_error",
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
 * The question being asked: the last turn of the thread, which must be the
 * visitor's. Read on its own, before the rest of the thread is verified, so an
 * over-long or obviously hostile question still gets its polite one-sentence
 * refusal rather than a bare 400.
 */
function lastQuestion(input: unknown): { role: "user"; text: string } | null {
  if (!Array.isArray(input) || input.length === 0) return null;
  const last: unknown = input[input.length - 1];
  if (typeof last !== "object" || last === null) return null;
  const { role, text } = last as { role?: unknown; text?: unknown };
  if (role !== "user" || typeof text !== "string") return null;
  return { role: "user", text };
}
