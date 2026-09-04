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
 * Flash-Lite — the cheapest model that can hold the whole league in its head.
 *
 * The digest is about 74,000 tokens and goes out with every single question, so
 * input price is the only price that matters here: a question costs a fraction
 * of a cent even when it is being paid for, and Flash-Lite is the model the free
 * tier is most generous with. What it needs from the model is a large context
 * window and the discipline to read it, not reasoning.
 *
 * **Pinned to a version, and the pin will go stale.** `gemini-2.5-flash-lite`
 * was written here first and Google had already stopped serving it to new keys —
 * a 404 saying "no longer available to new users", which is not what a 404
 * usually means and took a log to find. So when this starts returning 404, that
 * is what happened: list the models with
 *
 *     curl "https://generativelanguage.googleapis.com/v1beta/models?key=$KEY"
 *
 * and set `GEMINI_MODEL` to whichever flash-lite is current. That is an
 * environment variable rather than a deploy precisely so it can be fixed in a
 * minute. `gemini-flash-lite-latest` is a floating alias that never 404s, but it
 * lets the model change under a prompt tuned against a specific one — which is a
 * worse surprise than a clear error.
 */
const MODEL = process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";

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
  let lastStatus = 0;
  let retriedOverload = false;
  for (let attempt = 0; attempt < keys.size; attempt++) {
    const key = keys.take();
    if (key === null) break;

    const response = await fetch(
      `${ENDPOINT}/${MODEL}:streamGenerateContent?alt=sse&key=${key}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal,
        body: JSON.stringify({
          /*
            The league goes in `systemInstruction`, not in the conversation.

            Gemini 2.5 caches long identical prefixes automatically, and a
            prefix only stays identical if it is not being rebuilt behind each
            new question. Same text, same place, every request — which also
            means the digest cannot be pushed out of the window by a long
            conversation.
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
            // Roughly 400 words. Long enough for a table of eight rows, short
            // enough that a runaway generation is not a bill.
            maxOutputTokens: 800,
          },
          /*
            The model is being asked about a fictional league whose clubs have
            names like "Blaze Dominion", and it will occasionally be asked about
            a heavy defeat. Default safety settings read some of that as
            "violence". These loosen the two categories that misfire on football
            talk and leave the rest at their defaults.
          */
          safetySettings: [
            { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_ONLY_HIGH" },
            { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_ONLY_HIGH" },
          ],
        }),
      },
    );

    if (response.status === 429) {
      /*
        Google says how long to wait, so wait that long rather than a number
        guessed here.

        It matters most with one key, which is the normal case: cooling the only
        key for a flat minute takes the assistant offline for a minute, and a
        free-tier per-minute limit is usually clear again in a few seconds. The
        delay comes back in the error body as a `RetryInfo` with `retryDelay:
        "21s"`. Absent or unparseable, a minute is the fallback — that is the
        window a per-minute quota resets on.
      */
      const body = await response.text().catch(() => "");
      keys.cool(key, retryDelayMs(body));
      lastStatus = 429;
      continue;
    }

    /*
      503 is Google shedding the request — "spikes in demand are usually
      temporary". Worth one more try, but only if there is time for one.

      **The time check is the important half.** Measured during an outage on 4
      September, a 503 took between fifteen and seventy seconds to come back,
      against a function budget of thirty. A retry that fires after an
      eighteen-second failure cannot finish; it just turns an honest error into
      a killed function, which the visitor sees as nothing at all. So it retries
      only when the first attempt failed quickly enough that a second fits —
      which is exactly the case where retrying was going to help.
    */
    if (
      response.status === 503 &&
      !retriedOverload &&
      Date.now() - startedAt < RETRY_BUDGET_MS
    ) {
      retriedOverload = true;
      await new Promise((resolve) => setTimeout(resolve, 1_000));
      attempt -= 1;
      continue;
    }

    if (!response.ok || !response.body) {
      const detail = await response.text().catch(() => "");
      throw new GeminiError(
        `Gemini returned ${response.status}. ${detail.slice(0, 200)}`,
        response.status,
        response.status === 503
          ? "overloaded"
          : response.status === 404
            ? "model_gone"
            : "upstream",
      );
    }

    return readStream(response.body);
  }

  throw new GeminiError(
    lastStatus === 429 ? "Every key is rate limited." : "No key was available.",
    429,
    "rate_limited",
  );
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
function readStream(body: ReadableStream<Uint8Array>): StreamResult {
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
              model: MODEL,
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
