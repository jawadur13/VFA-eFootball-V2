import { describe, it, expect } from "vitest";
import { KeyRing, retryDelayMs } from "./gemini";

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
    expect(ring.take(2_000)).toBeNull();
  });

  it("hands it back once the cooldown has passed", () => {
    const ring = new KeyRing(["only"]);
    ring.cool("only", 60_000, 1_000);
    expect(ring.take(61_001)).toBe("only");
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
    expect(ring.take(1_000)).toBe("a");
    expect(ring.take(1_000)).toBe("c");
    expect(ring.take(1_000)).toBe("a");
  });

  it("returns null only when every key is cooling", () => {
    const ring = new KeyRing(["a", "b"]);
    ring.cool("a", 60_000, 0);
    expect(ring.take(1_000)).toBe("b");
    ring.cool("b", 60_000, 0);
    expect(ring.take(1_000)).toBeNull();
  });

  it("brings a key back the moment its minute is up, one at a time", () => {
    const ring = new KeyRing(["a", "b"]);
    ring.cool("a", 60_000, 0);
    ring.cool("b", 60_000, 30_000);

    expect(ring.take(10_000)).toBeNull();
    // `a` is free at 60s; `b` not until 90s.
    expect(ring.take(61_000)).toBe("a");
    expect(ring.take(61_000)).toBe("a");
    expect(ring.take(91_000)).toBe("b");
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
