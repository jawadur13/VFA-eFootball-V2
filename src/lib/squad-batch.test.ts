import { describe, expect, it } from "vitest";
import {
  NO_ARMBAND,
  cleanJersey,
  handOverArmband,
  orderSaves,
  rowFrom,
  rowProblem,
  sameRow,
  saveInSequence,
  saveSummary,
} from "./squad-batch";

describe("rowFrom / sameRow", () => {
  it("turns saved values into form strings", () => {
    expect(rowFrom(10, 1)).toEqual({ jersey: "10", captain: "1" });
    expect(rowFrom(null, null)).toEqual({ jersey: "", captain: NO_ARMBAND });
    expect(rowFrom(7, null, "FW")).toEqual({ jersey: "7", captain: NO_ARMBAND, position: "FW" });
  });

  it("ignores whitespace around the number and compares every field", () => {
    expect(sameRow({ jersey: " 9 ", captain: "none" }, { jersey: "9", captain: "none" })).toBe(true);
    expect(sameRow({ jersey: "9", captain: "1" }, { jersey: "9", captain: "none" })).toBe(false);
    expect(
      sameRow(
        { jersey: "9", captain: "none", position: "MF" },
        { jersey: "9", captain: "none", position: "FW" },
      ),
    ).toBe(false);
  });
});

describe("cleanJersey", () => {
  it("keeps digits only", () => {
    expect(cleanJersey("1a0")).toBe("10");
    expect(cleanJersey(" 7 ")).toBe("7");
    expect(cleanJersey("")).toBe("");
  });
});

describe("handOverArmband", () => {
  const values = {
    a: { jersey: "1", captain: "1" },
    b: { jersey: "2", captain: "2" },
    c: { jersey: "3", captain: NO_ARMBAND },
  };

  it("takes the armband off the previous wearer", () => {
    const next = handOverArmband(values, "c", "1");
    expect(next.c.captain).toBe("1");
    expect(next.a.captain).toBe(NO_ARMBAND);
    expect(next.b.captain).toBe("2");
  });

  it("taking an armband off touches nobody else", () => {
    const next = handOverArmband(values, "a", NO_ARMBAND);
    expect(next.a.captain).toBe(NO_ARMBAND);
    expect(next.b).toBe(values.b);
    expect(next.c).toBe(values.c);
  });

  it("does not mutate its input", () => {
    handOverArmband(values, "c", "1");
    expect(values.a.captain).toBe("1");
  });
});

describe("rowProblem", () => {
  it("accepts empty and 1–99", () => {
    expect(rowProblem({ jersey: "", captain: NO_ARMBAND })).toBeNull();
    expect(rowProblem({ jersey: "99", captain: NO_ARMBAND })).toBeNull();
  });
  it("names an out-of-range number", () => {
    expect(rowProblem({ jersey: "0", captain: NO_ARMBAND })).toMatch(/1 and 99/);
    expect(rowProblem({ jersey: "100", captain: NO_ARMBAND })).toMatch(/1 and 99/);
  });
});

describe("orderSaves", () => {
  it("puts armband-free rows first, then armbands by rank, stable otherwise", () => {
    const values = {
      a: { jersey: "", captain: "2" },
      b: { jersey: "", captain: NO_ARMBAND },
      c: { jersey: "", captain: "1" },
      d: { jersey: "", captain: NO_ARMBAND },
    };
    expect(orderSaves(["a", "b", "c", "d"], values)).toEqual(["b", "d", "c", "a"]);
  });
});

describe("saveInSequence", () => {
  it("saves one at a time, in order, and keeps going after a failure", async () => {
    const log: string[] = [];
    let running = 0;
    const results = await saveInSequence(["a", "b", "c"], async (id) => {
      running += 1;
      expect(running).toBe(1);
      log.push(id);
      await Promise.resolve();
      running -= 1;
      return { error: id === "b" ? "Nope." : null };
    });
    expect(log).toEqual(["a", "b", "c"]);
    expect(results).toEqual([
      { id: "a", error: null },
      { id: "b", error: "Nope." },
      { id: "c", error: null },
    ]);
  });

  it("turns a throw into a row error", async () => {
    const results = await saveInSequence(["a"], async () => {
      throw new Error("network");
    });
    expect(results[0].error).toMatch(/not saved/);
  });
});

describe("saveSummary", () => {
  it("all saved", () => {
    expect(saveSummary([{ id: "a", error: null }])).toEqual({
      kind: "success",
      message: "Saved 1 player.",
    });
    expect(
      saveSummary([
        { id: "a", error: null },
        { id: "b", error: null },
      ]).message,
    ).toBe("Saved 2 players.");
  });

  it("some saved", () => {
    const s = saveSummary([
      { id: "a", error: null },
      { id: "b", error: "x" },
      { id: "c", error: null },
    ]);
    expect(s.kind).toBe("partial");
    expect(s.message).toBe("Saved 2 players. 1 didn't save — the marked row shows why.");
  });

  it("none saved", () => {
    const s = saveSummary([
      { id: "a", error: "x" },
      { id: "b", error: "y" },
    ]);
    expect(s.kind).toBe("error");
    expect(s.message).toBe("Nothing was saved — the 2 marked rows show why.");
  });
});
