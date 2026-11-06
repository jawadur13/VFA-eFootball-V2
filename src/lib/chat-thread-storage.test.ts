import { describe, it, expect } from "vitest";
import { loadThread, saveThread } from "./chat-thread-storage";

function memory() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

describe("thread storage", () => {
  it("round-trips a thread, dropping the empty placeholder", () => {
    const store = memory();
    saveThread(store, {
      sessionId: "s1",
      messages: [
        { role: "user", text: "who won?" },
        { role: "model", text: "Aurora.", sig: "abc", outcome: "answered" },
        { role: "user", text: "and then?" },
        { role: "model", text: "" },
      ],
    });
    const back = loadThread(store);
    expect(back?.sessionId).toBe("s1");
    expect(back?.messages).toHaveLength(3);
    expect(back?.messages[1].sig).toBe("abc");
  });

  it("survives storage that throws", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("full");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    expect(() => saveThread(broken, { sessionId: "s", messages: [{ role: "user", text: "x" }] })).not.toThrow();
    expect(loadThread(broken)).toBeNull();
    expect(loadThread(null)).toBeNull();
  });

  it("ignores junk", () => {
    const store = memory();
    store.setItem("vfa-chat-thread", "{not json");
    expect(loadThread(store)).toBeNull();
    store.setItem("vfa-chat-thread", JSON.stringify({ sessionId: "s", messages: [{ role: "x" }, 4] }));
    expect(loadThread(store)).toBeNull();
  });
});
