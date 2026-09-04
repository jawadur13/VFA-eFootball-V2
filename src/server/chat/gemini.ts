import "server-only";

/**
 * Gemini, over plain `fetch`.
 *
 * **No SDK.** The whole of what this needs is one POST and a stream of
 * server-sent events; an SDK for that is a dependency to keep patched for ever
 * in exchange for saving thirty lines. `src/server/observability.ts` already
 * calls an external service this way, so this is the house style rather than an
 * exception to it.
 *
 * Two things live here: the key ring, and the request.
 */

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

/**
 * The models to try, in order.
 *
 * **Why this is a list and not a string.** Flash-Lite is the right primary: the
 * digest is about 74,000 tokens and goes out with every question, so input
 * price is the only price that matters, and it is the model the free tier is
 * most generous with. What the assistant needs is a large window and the
 * discipline to read it, not reasoning.
 *
 * But a free-tier request that size is the first thing shed when Google is
 * busy. On 4 September every flash-lite model returned 503 to this prompt for
 * the better part of an hour — "this model is currently experiencing high
 * demand" — while `gemini-3-flash-preview` answered the identical request in
 * four seconds. One model meant the assistant was simply down; a list means it
 * answers on the next one and nobody notices.
 *
 * Models also retire underneath you. `gemini-2.5-flash-lite` was the first
 * default here and the key issued the same day could not use it: a 404 reading
 * "no longer available to new users", which is not what a 404 usually means and
 * took a server log to find. A 404 therefore falls through to the next model
 * too, rather than taking the assistant off the air until somebody redeploys.
 *
 * Both are overridable, because the day this list is wrong should cost an
 * environment variable and not a deploy. List what a key can actually reach:
 *
 *     curl "https://generativelanguage.googleapis.com/v1beta/models?key=$KEY"
 */
const MODELS: string[] = [
  process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite",
  ...(process.env.GEMINI_FALLBACK_MODELS ?? "gemini-3-flash-preview")
    .split(",")
    .map((m) => m.trim())
    .filter((m) => m.length > 0),
];

/* ------------------------------------------------------------------ keys -- */

/**
 * A rotating set of API keys.
 *
 * Today it holds one, and every method is a no-op that returns it. It is
 * written anyway because the alternative is discovering on the day the quota
 * runs out that adding a second key means changing the calling code — and
 * because rotation logic written under that pressure is rotation logic with a
 * bug in it.
 *
 * **Worth knowing before adding keys**: Google applies free-tier limits *per
 * project*, not per key. Five keys from one account share one quota and buy
 * nothing. It only does anything with five separate Google accounts, which is
 * its own kind of trouble — a flagged account's key stops working silently, and
 * nothing tells you which one died.
 *
 * The cooldown is what makes rotation worth having at all: a key that has just
 * returned 429 is left alone for as long as Google asked, so a burst moves onto
 * the next key rather than hammering the exhausted one.
 */
export class KeyRing {
  private readonly keys: string[];
  private next = 0;
  /** key → the moment it may be used again. */
  private readonly cooling = new Map<string, number>();

  constructor(keys: string[]) {
    this.keys = keys.filter((k) => k.trim().length > 0);
  }

  get size(): number {
    return this.keys.length;
  }

  /**
   * The next usable key, or null when every one of them is cooling.
   *
   * Round-robin from wherever the last call left off, skipping any key still
   * in its cooldown. One pass — if none is available the caller is meant to
   * fail rather than wait, because a visitor watching an empty chat panel is
   * not helped by a request that eventually succeeds.
   */
  take(now = Date.now()): string | null {
    for (let i = 0; i < this.keys.length; i++) {
      const key = this.keys[(this.next + i) % this.keys.length];
      const until = this.cooling.get(key);
      if (until !== undefined && until > now) continue;
      this.next = (this.next + i + 1) % this.keys.length;
      return key;
    }
    return null;
  }

  /** Rate limited. Rest this key for as long as asked, and move the ring on. */
  cool(key: string, ms = 60_000, now = Date.now()): void {
    this.cooling.set(key, now + ms);
  }
}

/**
 * Built once per server instance, so the cooldowns actually persist between
 * requests — a ring rebuilt per call would forget that a key was exhausted and
 * walk straight back into the same 429.
 */
let ring: KeyRing | null = null;

export function keyRing(): KeyRing {
  if (!ring) {
    ring = new KeyRing((process.env.GEMINI_API_KEYS ?? "").split(","));
  }
  return ring;
}

/**
 * How long into a request a retry is still worth starting.
 *
 * The route has thirty seconds on Vercel Hobby. Eight leaves room for a second
 * attempt and the generation that follows it; past that, failing honestly beats
 * being killed halfway.
 */
const RETRY_BUDGET_MS = 8_000;

/* --------------------------------------------------------------- request -- */

export type Turn = { role: "user" | "model"; text: string };

export type Usage = { tokensIn: number; tokensOut: number; model: string };

export type StreamResult = {
  /** Text as it arrives. */
  chunks: AsyncGenerator<string>;
  /** Resolves once the stream is finished. Null if the model never reported. */
  usage: Promise<Usage | null>;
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
    super(message);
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
): Promise<StreamResult> {
  const keys = keyRing();
  if (keys.size === 0) {
    throw new GeminiError(
      "GEMINI_API_KEYS is not set. The assistant cannot answer anything.",
      500,
      "not_configured",
    );
  }

  const startedAt = Date.now();
  const payload = requestBody(system, history);
  let overloaded: GeminiError | null = null;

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
      const key = keys.take();
      if (key === null) break;

      const response = await headersWithin(
        `${ENDPOINT}/${model}:streamGenerateContent?alt=sse&key=${key}`,
        payload,
        signal,
        sliceFor(TOTAL_BUDGET_MS - (Date.now() - startedAt), modelsLeft),
      );

      /*
        Null means this model did not answer in time. Not an error to report —
        a model that is too slow to reach is indistinguishable, from here, from
        one that is shedding, and both mean "try the next one".
      */
      if (response === null) {
        modelCooling.set(model, Date.now() + MODEL_COOLDOWN_MS);
        overloaded ??= new GeminiError(
          `${model} sent nothing in the time it had.`,
          503,
          "overloaded",
        );
        break;
      }

      if (response.status === 429) {
        /*
          Google says how long to wait, so wait that long rather than a number
          guessed here.

          It matters most with one key, which is the normal case: cooling the
          only key for a flat minute takes the assistant offline for a minute,
          and a free-tier per-minute limit is usually clear again in seconds.
          The delay comes back in the error body as `retryDelay: "21s"`.
        */
        keys.cool(key, retryDelayMs(await response.text().catch(() => "")));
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
        if (!retried && Date.now() - startedAt < RETRY_BUDGET_MS) {
          retried = true;
          await new Promise((resolve) => setTimeout(resolve, 1_000));
          attempt -= 1;
          continue;
        }
        modelCooling.set(model, Date.now() + MODEL_COOLDOWN_MS);
        overloaded ??= new GeminiError(
          `${model} returned 503. ${(await response.text().catch(() => "")).slice(0, 160)}`,
          503,
          "overloaded",
        );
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
            overloaded ??= error;
            break;
          }
        }
        throw error;
      }

      modelCooling.delete(model);
      return readStream(response.body, model);
    }
  }

  if (overloaded) throw overloaded;
  throw new GeminiError("Every key is rate limited.", 429, "rate_limited");
}

/**
 * Wait only so long for a model to *start* answering.
 *
 * The timeout is on the response headers, not on the answer. Once a model has
 * begun, it may take as long as it likes — a long answer streaming for twenty
 * seconds is working exactly as intended, and aborting it would be the one
 * failure worse than slowness.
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
const TOTAL_BUDGET_MS = 24_000;
const MIN_SLICE_MS = 7_000;

/**
 * How long *this* model gets to start answering.
 *
 * A flat eight seconds was wrong in both directions, and the log showed it:
 * requests killed at 8,096 ms that succeeded on the identical question twenty
 * seconds later, and successful answers arriving at 36 seconds against a
 * thirty-second function budget.
 *
 * Two rules fix it. Share what is left between the models still to try, so the
 * first one cannot eat the budget — and **give the last model everything that
 * remains**, because cutting it short achieves nothing: there is no third model
 * to fall through to, so killing it converts an answer that was coming into an
 * error. A timeout is only ever worth having when there is somewhere to go.
 */
function sliceFor(remaining: number, modelsLeft: number): number {
  if (modelsLeft <= 1) return Math.max(remaining, MIN_SLICE_MS);
  return Math.max(Math.floor(remaining / modelsLeft), MIN_SLICE_MS);
}

/**
 * A model that has just shed a request, and when it may be asked again.
 *
 * The same idea as the key cooldown and for the same reason. Without it, every
 * question during an outage pays the primary's full timeout before reaching the
 * model that will actually answer — eight seconds added to every single
 * request, to re-learn something the last request already found out.
 *
 * Module-level, so it survives between requests on a warm instance. A cold one
 * pays the timeout once and then knows.
 */
const modelCooling = new Map<string, number>();
/*
  Five minutes, not one.

  A minute is shorter than the gap between two visitors' questions, so during an
  outage almost every request re-discovered that the primary was shedding and
  paid a full timeout to do it. Five means the first question after a failure
  pays, and the rest go straight to the model that works. It clears the moment
  the primary answers again.
*/
const MODEL_COOLDOWN_MS = 5 * 60_000;

/** The models worth trying now — or all of them, if none is. */
function availableModels(now = Date.now()): string[] {
  const usable = MODELS.filter((m) => (modelCooling.get(m) ?? 0) <= now);
  /*
    Everything is cooling. Try the lot anyway rather than refusing outright: a
    cooldown is a guess about the near future, and a guess is not a good enough
    reason to tell somebody no without asking.
  */
  return usable.length > 0 ? usable : MODELS;
}

async function headersWithin(
  url: string,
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
      headers: { "content-type": "application/json" },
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
      // Warmth needs a little room; facts come from the prompt, not from
      // sampling, so this does not trade accuracy for it.
      temperature: 0.7,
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


/**
 * Server-sent events into text.
 *
 * Each event is a line `data: {…}` holding a whole `GenerateContentResponse`,
 * whose one part is the next fragment of the answer. The final event carries
 * `usageMetadata`, which is the only place the token counts appear — hence the
 * separate promise: the caller starts writing to the visitor immediately and
 * learns what it cost when the stream ends.
 */
function readStream(body: ReadableStream<Uint8Array>, model: string): StreamResult {
  let settle: (usage: Usage | null) => void = () => {};
  const usage = new Promise<Usage | null>((resolve) => {
    settle = resolve;
  });

  async function* chunks(): AsyncGenerator<string> {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let reported: Usage | null = null;

    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        // Events are newline-delimited; the last piece may be half an event,
        // so it stays in the buffer until the rest of it arrives.
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (payload.length === 0 || payload === "[DONE]") continue;

          let parsed: GeminiChunk;
          try {
            parsed = JSON.parse(payload) as GeminiChunk;
          } catch {
            // A malformed event is not worth ending an answer over.
            continue;
          }

          const meta = parsed.usageMetadata;
          if (meta) {
            reported = {
              tokensIn: meta.promptTokenCount ?? 0,
              tokensOut: meta.candidatesTokenCount ?? 0,
              model,
            };
          }

          const text = parsed.candidates?.[0]?.content?.parts
            ?.map((p) => p.text ?? "")
            .join("");
          if (text) yield text;
        }
      }
    } finally {
      reader.releaseLock();
      settle(reported);
    }
  }

  return { chunks: chunks(), usage };
}

/**
 * How long Google asked us to wait, in milliseconds.
 *
 * A 429 body carries `{"@type": ".../RetryInfo", "retryDelay": "21s"}` among its
 * error details. Read out of the raw text rather than by parsing the envelope,
 * because the shape of that envelope is Google's to change and the only thing
 * wanted from it is one number.
 *
 * Clamped at both ends: never less than a second (a cooldown of zero is not a
 * cooldown), never more than five minutes (a daily quota reports a delay in
 * hours, and resting a key for hours is the same as having no key — better to
 * try again and fail honestly).
 */
export function retryDelayMs(body: string, fallback = 60_000): number {
  const match = body.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/);
  if (!match) return fallback;
  const seconds = Number(match[1]);
  if (!Number.isFinite(seconds)) return fallback;
  return Math.min(Math.max(seconds * 1000, 1_000), 5 * 60_000);
}

type GeminiChunk = {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
};
