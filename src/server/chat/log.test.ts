import { beforeEach, describe, expect, it, vi } from "vitest";

const inserted: Record<string, unknown>[] = [];
vi.mock("@/server/db", () => ({
  serviceClient: () => ({
    from: () => ({
      insert: async (row: Record<string, unknown>) => {
        inserted.push(row);
        return { error: null };
      },
    }),
  }),
}));

import { logExchange } from "./log";

beforeEach(() => {
  inserted.length = 0;
});

describe("logExchange privacy (audit SEC-11, SEC-12)", () => {
  it("stores a hash and a null ip, and a bounded user agent", async () => {
    await logExchange({
      sessionId: "s",
      question: "q",
      outcome: "answered",
      ip: "203.0.113.9",
      userAgent: "u".repeat(400),
    });
    const row = inserted[0];
    expect(row.ip).toBeNull();
    expect(row.ip_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(row)).not.toContain("203.0.113.9");
    expect((row.user_agent as string).length).toBe(120);
  });

  it("stores no hash when there was no address", async () => {
    await logExchange({ sessionId: "s", question: "q", outcome: "answered", ip: null });
    expect(inserted[0].ip_hash).toBeNull();
  });

  it("only ever stores a known refusal code", async () => {
    await logExchange({
      sessionId: "s",
      question: "q",
      outcome: "error",
      refusalReason: "TypeError: fetch failed https://x?key=AIzaSyABCDEF1234567890abcdef_-xyz",
    });
    expect(inserted[0].refusal_reason).toBe("internal_error");
    await logExchange({
      sessionId: "s",
      question: "q",
      outcome: "error",
      refusalReason: "cut_off:timeout",
    });
    expect(inserted[1].refusal_reason).toBe("cut_off:timeout");
  });
});

describe("deferExchange (written after the response, audit CHAT-1)", () => {
  it("schedules one callback now, and writes the row only once it is told what to write", async () => {
    const { deferExchange } = await import("./log");
    const scheduled: (() => Promise<void>)[] = [];
    const settleRow = deferExchange((cb) => void scheduled.push(cb));
    expect(scheduled).toHaveLength(1);

    const running = scheduled[0]();
    expect(inserted).toHaveLength(0);
    settleRow({ sessionId: "s", question: "q", outcome: "partial", refusalReason: "cut_off:timeout" });
    settleRow({ sessionId: "s", question: "second", outcome: "answered" }); // ignored
    await running;
    expect(inserted).toHaveLength(1);
    expect(inserted[0].outcome).toBe("partial");
  });

  it("writes nothing when told there is nothing to write", async () => {
    const { deferExchange } = await import("./log");
    const scheduled: (() => Promise<void>)[] = [];
    const settleRow = deferExchange((cb) => void scheduled.push(cb));
    settleRow(null);
    await scheduled[0]();
    expect(inserted).toHaveLength(0);
  });

  it("never throws, even if scheduling does", async () => {
    const { deferExchange } = await import("./log");
    const settleRow = deferExchange(() => {
      throw new Error("outside a request");
    });
    expect(() => settleRow({ sessionId: "s", question: "q", outcome: "error" })).not.toThrow();
    // Falls back to writing it directly.
    await new Promise((r) => setTimeout(r, 0));
    expect(inserted).toHaveLength(1);
  });
});
