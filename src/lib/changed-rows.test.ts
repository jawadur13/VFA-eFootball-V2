import { describe, expect, it } from "vitest";
import { changedIds, commitRow, setRow } from "./changed-rows";

describe("changedIds", () => {
  it("lists ids whose value differs from the baseline, in key order", () => {
    const base = { a: 1, b: 2, c: 3 };
    expect(changedIds(base, { a: 1, b: 5, c: 4 })).toEqual(["b", "c"]);
    expect(changedIds(base, base)).toEqual([]);
  });

  it("counts an id added after the baseline", () => {
    expect(changedIds({ a: 1 }, { a: 1, z: 9 })).toEqual(["z"]);
  });

  it("uses the custom equality", () => {
    const eq = (x: { n: number }, y: { n: number }) => x.n === y.n;
    expect(changedIds({ a: { n: 1 } }, { a: { n: 1 } }, eq)).toEqual([]);
    expect(changedIds({ a: { n: 1 } }, { a: { n: 1 } })).toEqual(["a"]);
  });

  it("a value edited back to its baseline is no longer changed", () => {
    const base = { a: "x" };
    const once = setRow({ a: "x" }, "a", "y");
    expect(changedIds(base, once)).toEqual(["a"]);
    expect(changedIds(base, setRow(once, "a", "x"))).toEqual([]);
  });
});

describe("setRow", () => {
  it("returns a new object and keeps the old one", () => {
    const v = { a: 1 };
    const next = setRow(v, "a", 2);
    expect(next).toEqual({ a: 2 });
    expect(v).toEqual({ a: 1 });
  });
});

describe("commitRow", () => {
  it("moves one id's current value into the baseline", () => {
    const base = { a: 1, b: 2 };
    const values = { a: 10, b: 20 };
    const nextBase = commitRow(base, values, "a");
    expect(nextBase).toEqual({ a: 10, b: 2 });
    expect(changedIds(nextBase, values)).toEqual(["b"]);
    expect(base).toEqual({ a: 1, b: 2 });
  });

  it("ignores an unknown id", () => {
    const base = { a: 1 };
    expect(commitRow(base, { a: 2 }, "zz")).toBe(base);
  });
});
