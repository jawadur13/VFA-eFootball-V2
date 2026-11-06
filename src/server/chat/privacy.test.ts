import { describe, expect, it } from "vitest";
import { hashAddress, truncateUserAgent, redactSecrets, USER_AGENT_MAX } from "./privacy";

describe("hashAddress", () => {
  it("is stable for one address and salt, and different across both", () => {
    const a = hashAddress("203.0.113.9", "salt-1");
    expect(a).toBe(hashAddress("203.0.113.9", "salt-1"));
    expect(a).not.toBe(hashAddress("203.0.113.10", "salt-1"));
    expect(a).not.toBe(hashAddress("203.0.113.9", "salt-2"));
  });
  it("never contains the address", () => {
    const h = hashAddress("203.0.113.9", "s");
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(h).not.toContain("203");
  });
  it("is null for no address", () => {
    expect(hashAddress(null, "s")).toBeNull();
    expect(hashAddress("", "s")).toBeNull();
  });
});

describe("truncateUserAgent", () => {
  it("cuts to the limit the database enforces", () => {
    expect(truncateUserAgent("x".repeat(500))).toHaveLength(USER_AGENT_MAX);
    expect(truncateUserAgent("curl/8")).toBe("curl/8");
    expect(truncateUserAgent(null)).toBeNull();
  });
});

describe("redactSecrets", () => {
  it("removes a key= query value", () => {
    expect(redactSecrets("GET https://x/y?alt=sse&key=AIzaSyABCDEF1234567890abcdef_-xyz failed")).toBe(
      "GET https://x/y?alt=sse&key=[redacted] failed",
    );
  });
  it("removes a bare Google key", () => {
    expect(redactSecrets("bad AIzaSyABCDEF1234567890abcdef_-xyz here")).toBe("bad [redacted] here");
  });
  it("leaves ordinary text alone", () => {
    expect(redactSecrets("socket hang up")).toBe("socket hang up");
  });
});
