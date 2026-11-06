import "server-only";

import { redactSecrets } from "./privacy";
import type { StopReason, StreamEnd, StreamResult, Usage } from "./gemini";

/**
 * Server-sent events into text.
 *
 * Each event is a line `data: {…}` holding a whole `GenerateContentResponse`,
 * whose one part is the next fragment of the answer. The final event carries
 * `usageMetadata` and the `finishReason` — hence the separate promise: the
 * caller starts writing to the visitor immediately and learns how the answer
 * ended, and what it cost, when the stream does.
 *
 * **Every read is raced against the deadline** (audit CHAT-1). A model that
 * stalls mid-answer used to be waited on until the platform killed the function
 * at thirty seconds, so the visitor saw the text stop with no explanation and
 * the log row was never written. Now the read loses the race, the body is
 * cancelled, and the answer ends as `timeout` with time left to say so.
 *
 * **And the way it ended is reported, not dropped** (audit CHAT-2). A
 * `finishReason` other than `STOP` — `MAX_TOKENS`, `SAFETY` and the rest — or
 * an `error` event in the stream means the text so far is not the whole
 * answer, and the caller needs to know that to log it and show it honestly.
 */
export function readStream(
  body: ReadableStream<Uint8Array>,
  model: string,
  { deadline, signal }: { deadline: number; signal?: AbortSignal },
): StreamResult {
  let settle: (end: StreamEnd) => void = () => {};
  const end = new Promise<StreamEnd>((resolve) => {
    settle = resolve;
  });

  async function* chunks(): AsyncGenerator<string> {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let reported: Usage | null = null;
    let finishReason: string | null = null;
    let stop: StopReason | null = null;
    let detail: string | null = null;

    /** One `data:` line. Returns whatever text it carried. */
    const take = (line: string): string | null => {
      if (!line.startsWith("data:")) return null;
      const payload = line.slice(5).trim();
      if (payload.length === 0 || payload === "[DONE]") return null;

      let parsed: GeminiChunk;
      try {
        parsed = JSON.parse(payload) as GeminiChunk;
      } catch {
        // A malformed event is not worth ending an answer over.
        return null;
      }

      // An error event ends the answer; nothing after it is worth reading.
      if (parsed.error) {
        stop = "upstream_error";
        detail = redactSecrets(
          String(parsed.error.message ?? parsed.error.status ?? "error"),
        ).slice(0, 300);
        return null;
      }

      const meta = parsed.usageMetadata;
      if (meta) {
        reported = {
          tokensIn: meta.promptTokenCount ?? 0,
          tokensOut: meta.candidatesTokenCount ?? 0,
          model,
        };
      }

      // The prompt itself was blocked: no candidates will follow.
      const blocked = parsed.promptFeedback?.blockReason;
      if (blocked) {
        finishReason = blocked;
        stop = "safety";
      }

      const candidate = parsed.candidates?.[0];
      if (candidate?.finishReason) finishReason = candidate.finishReason;

      return candidate?.content?.parts?.map((p) => p.text ?? "").join("") || null;
    };

    /*
      `take` sets `stop` from inside a closure, which TypeScript's narrowing
      cannot see; reading it through a function keeps the checks honest.
    */
    const current = (): StopReason | null => stop;

    /** Whole lines through `take`, stopping at an error event. */
    function* lines(text: string): Generator<string> {
      for (const line of text.split("\n")) {
        const out = take(line);
        if (stop === "upstream_error") return;
        if (out) yield out;
      }
    }

    try {
      while (current() === null) {
        const next = await readWithin(reader, deadline - Date.now(), signal);
        if (next === "timeout" || next === "aborted") {
          stop = next;
          // Stop the upstream body too; nobody is going to read the rest.
          await reader.cancel().catch(() => {});
          break;
        }
        if (next.done) break;
        buffer += decoder.decode(next.value, { stream: true });

        // Events are newline-delimited; the last piece may be half an event,
        // so it stays in the buffer until the rest of it arrives.
        const cut = buffer.lastIndexOf("\n");
        if (cut === -1) continue;
        const whole = buffer.slice(0, cut);
        buffer = buffer.slice(cut + 1);
        yield* lines(whole);
      }

      /*
        **The last event, which used to be thrown away.**

        The loop above parks whatever follows the final newline in `buffer`,
        waiting for the rest of it — and when the stream ends there is no rest.
        The closing event carries no trailing newline, so its text went nowhere:
        answers arrived ending mid-word, while the model reported a clean STOP
        and a healthy token count.

        That mismatch is what gave it away, after two wrong diagnoses. A
        429-character answer logged as 120 output tokens is not a model being
        cut off. It is a model that finished and a reader that stopped
        listening one event early.

        `decode()` with no argument also flushes a half-finished multi-byte
        character, which matters here: answers are often in Bangla, where every
        character is three bytes and a split one renders as a replacement mark.

        Not when the stream was cut: what is in the buffer then is half an event
        that will never be completed.
      */
      // Ended early on an event (an error, a blocked prompt): release the upstream.
      if (current() !== null) await reader.cancel().catch(() => {});

      if (current() === null) {
        buffer += decoder.decode();
        yield* lines(buffer);
      }

      if (current() === null) stop = stopFor(finishReason);
    } finally {
      try {
        reader.releaseLock();
      } catch {
        // A read still pending after cancel; the lock goes with the body.
      }
      settle({ usage: reported, finishReason, stop, detail });
    }
  }

  return { chunks: chunks(), end };
}

/** A finish reason, as the reason an answer is incomplete — or null for STOP. */
function stopFor(finishReason: string | null): StopReason | null {
  if (finishReason === null) return "no_finish";
  if (finishReason === "STOP") return null;
  if (finishReason === "MAX_TOKENS") return "length";
  if (SAFETY_REASONS.has(finishReason)) return "safety";
  return "other";
}

const SAFETY_REASONS: ReadonlySet<string> = new Set([
  "SAFETY",
  "RECITATION",
  "BLOCKLIST",
  "PROHIBITED_CONTENT",
  "SPII",
  "IMAGE_SAFETY",
]);

/**
 * The next read, or why there will not be one.
 *
 * `Promise.race` against the time left and the caller's signal. The losing
 * read is left pending; the caller cancels the reader, which settles it.
 */
async function readWithin(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  ms: number,
  signal: AbortSignal | undefined,
): Promise<ReadableStreamReadResult<Uint8Array> | "timeout" | "aborted"> {
  if (signal?.aborted) return "aborted";
  if (ms <= 0) return "timeout";

  let timer: ReturnType<typeof setTimeout> | undefined;
  let onAbort: (() => void) | undefined;
  const read = reader.read();
  // Settled by the cancel that follows a lost race; nobody awaits it then.
  read.catch(() => {});

  try {
    return await Promise.race([
      read,
      new Promise<"timeout">((resolve) => {
        timer = setTimeout(() => resolve("timeout"), ms);
      }),
      new Promise<"aborted">((resolve) => {
        onAbort = () => resolve("aborted");
        signal?.addEventListener("abort", onAbort, { once: true });
      }),
    ]);
  } finally {
    clearTimeout(timer);
    if (onAbort) signal?.removeEventListener("abort", onAbort);
  }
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
  candidates?: {
    content?: { parts?: { text?: string }[] };
    finishReason?: string;
  }[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  error?: { code?: number; message?: string; status?: string };
};

