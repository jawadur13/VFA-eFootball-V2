import { describe, expect, it } from "vitest";
import { bioCounter } from "./bio-counter";
import { BIO_MAX } from "./limits";

describe("bioCounter", () => {
  it("counts against the shared limit", () => {
    expect(bioCounter("")).toEqual({ label: `0 / ${BIO_MAX}`, over: false });
    expect(bioCounter("abc")).toEqual({ label: `3 / ${BIO_MAX}`, over: false });
  });
  it("is fine at exactly the limit and over one past it", () => {
    expect(bioCounter("x".repeat(BIO_MAX)).over).toBe(false);
    expect(bioCounter("x".repeat(BIO_MAX + 1)).over).toBe(true);
  });
  it("takes a custom limit", () => {
    expect(bioCounter("abcd", 3)).toEqual({ label: "4 / 3", over: true });
  });
});
