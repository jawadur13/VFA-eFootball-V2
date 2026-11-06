import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { KeyRing, readStream, retryDelayMs } from "./gemini";

/**
 * The key ring.
 *
 * Tested because it is the one piece of the assistant that is written for a
 * situation which does not exist yet: today the list holds a single key and
 * every path through this class is trivial. The day a second key is added is
 * exactly the day nobody will want to be debugging round-robin arithmetic — so
 * the behaviour is pinned now, while it is cheap.
 *
 * The clock is injected rather than mocked. Cooldowns are the whole point of
 * this class and a test that has to sleep for a minute to check one is a test
 * nobody runs.
 */

describe("with one key", () => {
  it("hands back the same key every time", () => {
    const ring = new KeyRing(["only"]);
    expect(ring.take()).toBe("only");
    expect(ring.take()).toBe("only");
    expect(ring.take()).toBe("only");
  });

  it("has nothing left when that key is cooling", () => {
    const ring = new KeyRing(["only"]);
    ring.cool("only", 60_000, 1_000);
    expect(ring.take(undefined, 2_000)).toBeNull();
  });

  it("hands it back once the cooldown has passed", () => {
    const ring = new KeyRing(["only"]);
    ring.cool("only", 60_000, 1_000);
    expect(ring.take(undefined, 61_001)).toBe("only");
  });
});

describe("with several", () => {
  it("rotates", () => {
    const ring = new KeyRing(["a", "b", "c"]);
    expect([ring.take(), ring.take(), ring.take(), ring.take()]).toEqual([
      "a",
      "b",
      "c",
      "a",
    ]);
  });

  it("skips a key that is cooling and carries on", () => {
    const ring = new KeyRing(["a", "b", "c"]);
    ring.cool("b", 60_000, 0);
    expect(ring.take(undefined, 1_000)).toBe("a");
    expect(ring.take(undefined, 1_000)).toBe("c");
    expect(ring.take(undefined, 1_000)).toBe("a");
  });

  it("returns null only when every key is cooling", () => {
    const ring = new KeyRing(["a", "b"]);
    ring.cool("a", 60_000, 0);
    expect(ring.take(undefined, 1_000)).toBe("b");
    ring.cool("b", 60_000, 0);
    expect(ring.take(undefined, 1_000)).toBeNull();
  });

  it("brings a key back the moment its minute is up, one at a time", () => {
    const ring = new KeyRing(["a", "b"]);
    ring.cool("a", 60_000, 0);
    ring.cool("b", 60_000, 30_000);

    expect(ring.take(undefined, 10_000)).toBeNull();
    // `a` is free at 60s; `b` not until 90s.
    expect(ring.take(undefined, 61_000)).toBe("a");
    expect(ring.take(undefined, 61_000)).toBe("a");
    expect(ring.take(undefined, 91_000)).toBe("b");
  });
});

describe("the list itself", () => {
  it("ignores blanks, which is what a trailing comma leaves behind", () => {
    // `GEMINI_API_KEYS=abc,` is the overwhelmingly likely way this happens, and
    // an empty string sent as a key is a 400 from Google rather than a 429 —
    // so it would not even cool, it would throw.
    const ring = new KeyRing(["abc", "", "  "]);
    expect(ring.size).toBe(1);
    expect(ring.take()).toBe("abc");
  });

  it("is empty when nothing is configured", () => {
    expect(new KeyRing([""]).size).toBe(0);
    expect(new KeyRing([]).take()).toBeNull();
  });
});

describe("how long Google asked us to wait", () => {
  it("reads the delay out of a 429 body", () => {
    const body = JSON.stringify({
      error: {
        code: 429,
        details: [
          { "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay: "21s" },
        ],
      },
    });
    expect(retryDelayMs(body)).toBe(21_000);
  });

  it("handles a fractional delay", () => {
    expect(retryDelayMs('{"retryDelay": "7.5s"}')).toBe(7_500);
  });

  it("falls back when there is nothing to read", () => {
    // The shape of that envelope is Google's to change, and a parse failure
    // must not become an exception on the error path.
    expect(retryDelayMs("")).toBe(60_000);
    expect(retryDelayMs("not json at all")).toBe(60_000);
    expect(retryDelayMs('{"error":{"code":429}}')).toBe(60_000);
  });

  it("never rests a key for less than a second", () => {
    // A cooldown of zero is not a cooldown — it is a loop back into the 429.
    expect(retryDelayMs('{"retryDelay": "0s"}')).toBe(1_000);
  });

  it("never rests a key for hours, whatever it is told", () => {
    /*
      A daily quota reports its delay in hours. Honouring that would take the
      assistant off the air for the rest of the day on one key — better to try
      again in five minutes and fail honestly than to guarantee failure.
    */
    expect(retryDelayMs('{"retryDelay": "3600s"}')).toBe(5 * 60_000);
  });
});

describe("quotas are per model, not per key", () => {
  /*
    Gemini allows each model its own quota. A key spent on flash-lite is
    perfectly good on the next model in the list, and treating it as spent
    everywhere threw the fallback away at exactly the moment it was needed —
    one model running out took the whole assistant off the air.
  */
  const scope = (model: string, key: string) => `${model}\u0000${key}`;

  it("keeps one model's exhaustion off another", () => {
    const ring = new KeyRing(["k"]);
    ring.cool(scope("flash-lite", "k"), 60_000, 0);

    expect(ring.take("flash-lite", 1_000)).toBeNull();
    expect(ring.take("flash-preview", 1_000)).toBe("k");
  });

  it("still blocks the model that was actually rate limited", () => {
    const ring = new KeyRing(["k"]);
    ring.cool(scope("flash-lite", "k"), 60_000, 0);
    expect(ring.take("flash-lite", 59_000)).toBeNull();
    expect(ring.take("flash-lite", 61_000)).toBe("k");
  });

  it("asks about the bare key when no model is named", () => {
    // What a caller with a single model wants, and what the older tests above
    // are checking.
    const ring = new KeyRing(["k"]);
    ring.cool("k", 60_000, 0);
    expect(ring.take(undefined, 1_000)).toBeNull();
  });
});

/* ------------------------------------------------------------ the stream -- */

/**
 * How an answer ends (audit CHAT-1, CHAT-2).
 *
 * The model's stream used to be read until it closed, however long that took,
 * and every event's `finishReason` and `error` were thrown away — so a stall
 * ran into the platform's 30-second kill with no log row, and an answer stopped
 * for safety or length was logged as answered.
 */
describe("readStream", () => {
  const encoder = new TextEncoder();

  /** A body that delivers these SSE lines and then closes. */
  function sse(...events: unknown[]): ReadableStream<Uint8Array> {
    const text = events.map((e) => `data: ${JSON.stringify(e)}\r\n\r\n`).join("");
    return new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(text));
        controller.close();
      },
    });
  }

  const part = (text: string) => ({ candidates: [{ content: { parts: [{ text }] } }] });
  const finish = (reason: string) => ({
    candidates: [{ content: { parts: [{ text: "" }] }, finishReason: reason }],
    usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 3 },
  });

  async function drain(result: { chunks: AsyncGenerator<string> }): Promise<string> {
    let text = "";
    for await (const chunk of result.chunks) text += chunk;
    return text;
  }

  const later = () => Date.now() + 5_000;

  it("a clean STOP is a finished answer, with its usage", async () => {
    const result = readStream(sse(part("Blaze "), part("Dominion."), finish("STOP")), "m", {
      deadline: later(),
    });
    expect(await drain(result)).toBe("Blaze Dominion.");
    const end = await result.end;
    expect(end.stop).toBeNull();
    expect(end.finishReason).toBe("STOP");
    expect(end.usage).toEqual({ tokensIn: 10, tokensOut: 3, model: "m" });
  });

  it("reports a SAFETY stop instead of dropping it", async () => {
    const result = readStream(sse(part("Well, "), finish("SAFETY")), "m", { deadline: later() });
    expect(await drain(result)).toBe("Well, ");
    const end = await result.end;
    expect(end.stop).toBe("safety");
    expect(end.finishReason).toBe("SAFETY");
  });

  it("reports MAX_TOKENS as a length stop", async () => {
    const result = readStream(sse(part("A long"), finish("MAX_TOKENS")), "m", { deadline: later() });
    await drain(result);
    expect((await result.end).stop).toBe("length");
  });

  it("reports a prompt the model blocked outright", async () => {
    const result = readStream(sse({ promptFeedback: { blockReason: "SAFETY" } }), "m", {
      deadline: later(),
    });
    expect(await drain(result)).toBe("");
    expect((await result.end).stop).toBe("safety");
  });

  it("stops at an in-stream error and says what it was", async () => {
    const result = readStream(
      sse(
        part("Half an "),
        { error: { code: 500, message: "Internal error encountered.", status: "INTERNAL" } },
        part("never shown"),
      ),
      "m",
      { deadline: later() },
    );
    expect(await drain(result)).toBe("Half an ");
    const end = await result.end;
    expect(end.stop).toBe("upstream_error");
    expect(end.detail).toMatch(/Internal error/);
  });

  it("a stream that ends without any finish reason did not finish", async () => {
    const result = readStream(sse(part("Cut")), "m", { deadline: later() });
    await drain(result);
    expect((await result.end).stop).toBe("no_finish");
  });

  it("a reader that never resolves ends by the deadline, and is cancelled", async () => {
    let cancelled = false;
    const stalled = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(part("So far"))}\n`));
        // …and nothing else, ever.
      },
      cancel() {
        cancelled = true;
      },
    });

    const started = Date.now();
    const result = readStream(stalled, "m", { deadline: started + 100 });
    expect(await drain(result)).toBe("So far");
    const elapsed = Date.now() - started;
    expect(elapsed).toBeGreaterThanOrEqual(90);
    expect(elapsed).toBeLessThan(2_000);
    expect((await result.end).stop).toBe("timeout");
    expect(cancelled).toBe(true);
  });

  it("stops when the caller aborts, mid-stream", async () => {
    const stalled = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(part("Hi"))}\n`));
      },
    });
    const abort = new AbortController();
    const result = readStream(stalled, "m", { deadline: later(), signal: abort.signal });
    setTimeout(() => abort.abort(), 20);
    expect(await drain(result)).toBe("Hi");
    expect((await result.end).stop).toBe("aborted");
  });
});

describe("the API key", () => {
  it("travels in a header, never in the URL, and never survives into an error", async () => {
    const { vi } = await import("vitest");
    const key = "AIzaSyABCDEF1234567890abcdef_-xyz";
    process.env.GEMINI_API_KEYS = key;
    const { ask, GeminiError } = await import("./gemini");

    const calls: { url: string; headers: Record<string, string> }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      calls.push({ url, headers: init.headers as Record<string, string> });
      // Google echoing the request URL back in an error body.
      return new Response(`bad request for ${url}?key=${key}`, { status: 400 });
    });
    try {
      const failure = await ask("system", [{ role: "user", text: "hi" }]).catch((e: unknown) => e);
      expect(failure).toBeInstanceOf(GeminiError);
      expect((failure as Error).message).not.toContain(key);
      expect(calls.length).toBeGreaterThan(0);
      for (const call of calls) {
        expect(call.url).not.toMatch(/key=/i);
        expect(call.url).not.toContain(key);
        expect(call.headers["x-goog-api-key"]).toBe(key);
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("samples at a low temperature", () => {
    const source = readFileSync(join(__dirname, "gemini.ts"), "utf8");
    expect(source).toMatch(/temperature: 0\.3,/);
  });
});
