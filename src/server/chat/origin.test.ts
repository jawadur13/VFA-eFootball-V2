import { describe, expect, it } from "vitest";
import { allowedOrigins, originAllowed } from "./origin";

/**
 * The chat endpoint answers the site's own pages and nobody else's (audit
 * SEC-4d). A browser always sends `Origin` on a POST, so a page elsewhere that
 * tries to use the assistant as a free model is refused before anything is
 * counted, logged or paid for.
 */

const prod = allowedOrigins({
  siteUrl: "https://vfa.example.com",
  vercelUrl: "vfa-abc123.vercel.app",
  development: false,
});

describe("in production", () => {
  it("accepts the site's own origin", () => {
    expect(originAllowed("https://vfa.example.com", prod)).toBe(true);
  });

  it("accepts the deployment's own address", () => {
    expect(originAllowed("https://vfa-abc123.vercel.app", prod)).toBe(true);
  });

  it("refuses anybody else", () => {
    expect(originAllowed("https://evil.example", prod)).toBe(false);
    expect(originAllowed("https://vfa.example.com.evil.example", prod)).toBe(false);
    expect(originAllowed("http://vfa.example.com", prod)).toBe(false);
  });

  it("refuses a request with no origin, or a nonsense one", () => {
    expect(originAllowed(null, prod)).toBe(false);
    expect(originAllowed("null", prod)).toBe(false);
    expect(originAllowed("not a url", prod)).toBe(false);
  });

  it("refuses localhost", () => {
    expect(originAllowed("http://localhost:3000", prod)).toBe(false);
  });
});

describe("in development", () => {
  const dev = allowedOrigins({
    siteUrl: "https://vfa.example.com",
    development: true,
  });

  it("also accepts localhost on any port", () => {
    expect(originAllowed("http://localhost:3000", dev)).toBe(true);
    expect(originAllowed("http://localhost:3001", dev)).toBe(true);
    expect(originAllowed("http://127.0.0.1:3000", dev)).toBe(true);
  });

  it("still refuses anybody else", () => {
    expect(originAllowed("https://evil.example", dev)).toBe(false);
  });
});

it("tolerates a trailing slash in the configured site URL", () => {
  const set = allowedOrigins({ siteUrl: "https://vfa.example.com/", development: false });
  expect(originAllowed("https://vfa.example.com", set)).toBe(true);
});
