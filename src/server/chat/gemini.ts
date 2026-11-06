import "server-only";

import { MODEL_COOLDOWN_MS, RETRY_BUDGET_MS } from "@/server/limits";
import { keyRing } from "./key-ring";
import { availableModels, MODELS, modelCooling, sliceFor } from "./models";
import { redactSecrets } from "./privacy";
import { readStream, retryDelayMs } from "./sse";

// The key ring and the stream reader live in their own files; re-exported so
// callers keep one import path.
export { KeyRing, keyRing } from "./key-ring";
export { readStream, retryDelayMs } from "./sse";

/**
 * Gemini, over plain `fetch`.
 *
 * **No SDK.** The whole of what this needs is one POST and a stream of
 * server-sent events; an SDK for that is a dependency to keep patched for ever
 * in exchange for saving thirty lines. `src/server/observability.ts` already
 * calls an external service this way, so this is the house style rather than an
 * exception to it.
 *
 * This file is the request; `key-ring.ts`, `models.ts` and `sse.ts` hold the rest.
 */

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

/**
 * How much budget must remain for a retry to be worth starting.
 *
 * Enough for a second attempt and the generation that follows it. With less
 * than this left, failing honestly beats being killed halfway through an
 * answer somebody is already reading.
 */

/* --------------------------------------------------------------- request -- */

export type Turn = { role: "user" | "model"; text: string };

export type Usage = { tokensIn: number; tokensOut: number; model: string };

/**
 * Why an answer stopped before the model said it had finished.
 *
 * - `timeout`: the stream went quiet past the request's deadline;
 * - `aborted`: the caller's signal fired (the visitor stopped or left);
 * - `length`: the model ran out of output tokens (`MAX_TOKENS`);
 * - `safety`: the model stopped itself, or blocked the prompt, on a content
 *   rule (`SAFETY`, `RECITATION`, `BLOCKLIST`, `PROHIBITED_CONTENT`, `SPII`…);
 * - `upstream_error`: an `error` event arrived in the stream;
 * - `other`: any other finish reason that is not `STOP`;
 * - `no_finish`: the stream closed without a finish reason at all.
 */
export type StopReason =
  | "timeout"
  | "aborted"
  | "length"
  | "safety"
  | "upstream_error"
  | "other"
  | "no_finish";

export type StreamEnd = {
  /** Null if the model never reported. */
  usage: Usage | null;
  /** The last `finishReason` (or prompt `blockReason`) the stream carried. */
  finishReason: string | null;
  /** Null when the model finished cleanly with `STOP`. */
  stop: StopReason | null;
  /** The upstream error message, when there was one. For the log only. */
  detail: string | null;
};

export type StreamResult = {
  /** Text as it arrives. */
  chunks: AsyncGenerator<string>;
  /** Resolves once the stream is finished, however it finished. */
  end: Promise<StreamEnd>;
};

/**
 * Why the model could not answer.
 *
 * Three quite different failures used to arrive as one opaque "something went
 * wrong": no key configured, the model overloaded, and the model retired out
 * from under a new key. Telling them apart took a server log every time, and on
 * a deployment whose logs are somewhere else it took guesswork. So the reason
 * travels with the error, reaches the visitor as different words, and is
 * written to the row — which is the only copy anyone will have later.
 */
export type FailureReason =
  | "not_configured"
  | "overloaded"
  | "rate_limited"
  | "model_gone"
  | "upstream";

export class GeminiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly reason: FailureReason = "upstream",
  ) {
    // Whatever Google echoed back may include the request URL, and with it the
    // key. The message is stored and logged, so it is scrubbed here, once.
    super(redactSecrets(message));
    this.name = "GeminiError";
  }
}

/**
 * Ask the model, streaming the answer back as it is written.
 *
 * Streaming is not a flourish. The prompt is 74,000 tokens, so the first token
 * takes a second or two to arrive and the full answer several — a panel that
 * shows nothing for five seconds reads as broken, and the same answer arriving
 * word by word reads as fast.
 *
 * On a 429 the key is cooled and the request retried on the next one. Any other
 * failure is not retried: a 400 is a bug in what we sent and will fail
 * identically the second time.
 */
export async function ask(
  system: string,
  history: Turn[],
  signal?: AbortSignal,
  /**
   * When this request must have stopped waiting, as a timestamp.
   *
   * Passed in rather than measured here, because the clock that matters starts
   * when the *request* does. Building the digest happens before this function
   * is reached and comes out of the same thirty seconds; a budget counted from
   * here overran on the live site by exactly that much, and the answer was cut
   * off mid-sentence at 29.8 seconds — which the visitor reads as a broken
   * answer rather than a timeout.
   */
  deadline = Date.now() + 24_000,
): Promise<StreamResult> {
  const keys = keyRing();
  if (keys.size === 0) {
    throw new GeminiError(
      "GEMINI_API_KEYS is not set. The assistant cannot answer anything.",
      500,
      "not_configured",
    );
  }

  const payload = requestBody(system, history);
  /*
    Every model's failure, not just the first.

    Recording only the earliest one produced a log line naming a single model,
    which reads as "that model was tried and nothing else was" — and I drew
    exactly that wrong conclusion from it before checking. The line now says
    what each of them did, because the useful question during an outage is
    whether they all refused or only one did.
  */
  const failures: string[] = [];

  /*
    Every model in turn, and every key within each.

    Models outermost because the failure this exists for is a model being shed,
    not a key being spent: on 4 September the free tier returned 503 to this
    prompt on all three flash-lite models for the best part of an hour, while a
    different model answered the identical request in four seconds. Trying the
    second key of an overloaded model just fails twice.
  */
  const models = availableModels();

  for (const [index, model] of models.entries()) {
    // Counting this one — it is the divisor for its own share of the budget.
    const modelsLeft = models.length - index;
    let retried = false;


    for (let attempt = 0; attempt < keys.size; attempt++) {
      const key = keys.take(model);
      if (key === null) break;

      const response = await headersWithin(
        `${ENDPOINT}/${model}:streamGenerateContent?alt=sse`,
        key,
        payload,
        signal,
        sliceFor(deadline - Date.now(), modelsLeft),
      );

      /*
        Null means this model did not answer in time. Not an error to report —
        a model that is too slow to reach is indistinguishable, from here, from
        one that is shedding, and both mean "try the next one".
      */
      if (response === null) {
        modelCooling.set(model, Date.now() + MODEL_COOLDOWN_MS);
        failures.push(`${model}: silent`);
        break;
      }

      if (response.status === 429) {
        /*
          The pair, not the key.

          Gemini's quotas are per model — flash-lite and flash-preview have
          separate allowances — so a 429 from one says nothing about the other.
          Cooling the key took the whole assistant off the air because one model
          in the list had been used up, which is precisely the situation the
          list exists to survive.

          How long comes from Google rather than from a number guessed here: the
          error body carries `retryDelay: "21s"`. With one key a flat minute
          would be a minute of silence for a limit that usually clears in
          seconds.
        */
        keys.cool(
          `${model}\u0000${key}`,
          retryDelayMs(await response.text().catch(() => "")),
        );
        continue;
      }

      /*
        A 503 is Google shedding the request. Retry it once on the same model,
        but only if the first attempt failed fast enough that a second fits.

        **The time check is the important half.** Measured during that outage, a
        503 took between fifteen and seventy seconds to come back, against a
        thirty-second function budget. A retry fired after an eighteen-second
        failure cannot finish; it converts an honest error into a killed
        function, which the visitor sees as nothing at all.
      */
      if (response.status === 503) {
        if (!retried && deadline - Date.now() > RETRY_BUDGET_MS) {
          retried = true;
          await new Promise((resolve) => setTimeout(resolve, 1_000));
          attempt -= 1;
          continue;
        }
        modelCooling.set(model, Date.now() + MODEL_COOLDOWN_MS);
        failures.push(`${model}: 503 shed`);
        break; // this model is shedding; try the next one
      }

      if (!response.ok || !response.body) {
        const detail = await response.text().catch(() => "");
        const error = new GeminiError(
          `${model} returned ${response.status}. ${detail.slice(0, 160)}`,
          response.status,
          response.status === 404 ? "model_gone" : "upstream",
        );
        /*
          A retired model is the next model's problem to solve, not a reason to
          give up — this is exactly the case the fallback list exists for, and
          it has already happened once to a key issued the same day.
        */
        if (response.status === 404) {
          // Retirement is permanent, so rest it for far longer than an outage.
          modelCooling.set(model, Date.now() + 24 * 60 * 60_000);
          if (model !== MODELS[MODELS.length - 1]) {
            failures.push(`${model}: 404 retired`);
            break;
          }
        }
        throw error;
      }

      modelCooling.delete(model);
      return readStream(response.body, model, { deadline, signal });
    }
  }

  if (failures.length > 0) {
    throw new GeminiError(
      `No model answered — ${failures.join("; ")}.`,
      503,
      "overloaded",
    );
  }
  throw new GeminiError("Every key is rate limited.", 429, "rate_limited");
}

/**
 * Wait only so long for a model to *start* answering.
 *
 * This timeout is on the response headers only. Once a model has begun, the
 * answer is bounded by the request's own deadline instead (`readStream`): a
 * long answer streaming for twenty seconds is working as intended, but one that
 * goes quiet must still end before the platform kills the function, or the
 * visitor sees a silent stop and nothing is logged (audit CHAT-1).
 *
 * Why it is needed: falling through to a second model is only useful if there
 * is time left to use it. Measured, a healthy model returns headers in two to
 * four seconds and a shedding one takes fifteen to seventy — so without a cap
 * the primary's 503 eats the whole thirty-second budget and the fallback
 * answers into a function that has already been killed. That is precisely what
 * happened on the first attempt: a correct answer, at thirty-seven seconds.
 *
 * The caller's own signal is honoured too, so a visitor closing the panel still
 * stops the request rather than waiting for this.
 */


async function headersWithin(
  url: string,
  key: string,
  body: string,
  signal: AbortSignal | undefined,
  timeoutMs: number,
): Promise<Response | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort, { once: true });

  try {
    return await fetch(url, {
      method: "POST",
      // A header, not `?key=`: a URL is logged by proxies, tracing and error
      // messages; a header is not.
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      signal: controller.signal,
      body,
    });
  } catch (error) {
    // The visitor left. That is not a model failure and must not be retried
    // on the next one.
    if (signal?.aborted) throw error;
    if ((error as Error)?.name === "AbortError") return null;
    throw error;
  } finally {
    /*
      Cleared as soon as the headers are in. The body is still streaming at this
      point and must not be aborted — this timer only ever guarded the wait for
      the first byte.
    */
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

/** The same body every time, built once rather than per model attempt. */
function requestBody(system: string, history: Turn[]): string {
  return JSON.stringify({
    /*
      The league goes in `systemInstruction`, not in the conversation.

      Gemini caches long identical prefixes automatically, and a prefix only
      stays identical if it is not being rebuilt behind each new question. Same
      text, same place, every request — which also means the digest cannot be
      pushed out of the window by a long conversation.
    */
    systemInstruction: { parts: [{ text: system }] },
    contents: history.map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.text }],
    })),
    generationConfig: {
      // Low, because this bot must never change a number: facts come from the
      // prompt and sampling noise is the only way they get altered (CHAT-3).
      temperature: 0.3,
      /*
        3000, and it is not a limit on the answer's length.

        **Thinking tokens count against this**, and that is what it is sized
        for. Gemini 3 models reason before they write, invisibly, and at 800
        the fallback model spent 768 of them thinking and had nothing left to
        say with: answers arrived cut off mid-sentence, which reads as a bug in
        the answer rather than a truncation.

        No `thinkingConfig` here, deliberately. `thinkingBudget: 0` would stop
        it, and 3.5-flash-lite rejects that field with a 400; `thinkingLevel:
        "low"` is accepted by both and still left 556 tokens of thinking. There
        is no one setting that fits every model in the list, and a per-model
        config is a thing to keep correct for ever. A ceiling generous enough
        for the worst of them costs a fraction of a cent per question — the
        answer itself is still two hundred tokens — and cannot 400.
      */
      maxOutputTokens: 3000,
    },
    /*
      The model is being asked about a league whose clubs have names like
      "Blaze Dominion", and it will be asked about heavy defeats. Default safety
      settings read some of that as violence. These loosen the two categories
      that misfire on football talk and leave the rest at their defaults.
    */
    safetySettings: [
      { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_ONLY_HIGH" },
      { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_ONLY_HIGH" },
    ],
  });
}


