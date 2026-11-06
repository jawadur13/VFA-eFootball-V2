import { describe, expect, it } from "vitest";
import { isOwnStorageUrl } from "./storage-url";

const BASE = "https://codumhpwmlmweptbessv.supabase.co";
const OK = `${BASE}/storage/v1/object/public/media/crests/a.png`;

describe("isOwnStorageUrl", () => {
  it("accepts a public media object on the project", () => {
    expect(isOwnStorageUrl(OK, BASE)).toBe(true);
    expect(isOwnStorageUrl(OK, `${BASE}/`)).toBe(true);
  });
  it("rejects other hosts, including look-alikes", () => {
    expect(isOwnStorageUrl("https://evil.example/storage/v1/object/public/media/a.png", BASE)).toBe(false);
    expect(isOwnStorageUrl(`${BASE}.evil.example/storage/v1/object/public/media/a.png`, BASE)).toBe(false);
    expect(isOwnStorageUrl(`https://user@evil.example/@${BASE.slice(8)}/storage/v1/object/public/media/a.png`, BASE)).toBe(false);
  });
  it("rejects http", () => {
    expect(isOwnStorageUrl(OK.replace("https:", "http:"), BASE)).toBe(false);
  });
  it("rejects other buckets and paths", () => {
    expect(isOwnStorageUrl(`${BASE}/storage/v1/object/public/other/a.png`, BASE)).toBe(false);
    expect(isOwnStorageUrl(`${BASE}/storage/v1/object/public/media`, BASE)).toBe(false);
    expect(isOwnStorageUrl(`${BASE}/storage/v1/object/public/media/`, BASE)).toBe(false);
  });
  it("rejects path traversal, plain and encoded", () => {
    expect(isOwnStorageUrl(`${BASE}/storage/v1/object/public/media/../x/a.png`, BASE)).toBe(false);
    expect(isOwnStorageUrl(`${BASE}/storage/v1/object/public/media/%2e%2e/a.png`, BASE)).toBe(false);
    expect(isOwnStorageUrl(`${BASE}/storage/v1/object/public/media/a%2f..%2fb.png`, BASE)).toBe(false);
    expect(isOwnStorageUrl(`${BASE}/storage/v1/object/public/media/a${String.fromCharCode(92)}..${String.fromCharCode(92)}b.png`, BASE)).toBe(false);
  });
  it("rejects query strings and fragments", () => {
    expect(isOwnStorageUrl(`${OK}?x=1`, BASE)).toBe(false);
    expect(isOwnStorageUrl(`${OK}#f`, BASE)).toBe(false);
  });
  it("rejects junk and a missing base", () => {
    expect(isOwnStorageUrl("not a url", BASE)).toBe(false);
    expect(isOwnStorageUrl("", BASE)).toBe(false);
    expect(isOwnStorageUrl(OK, "")).toBe(false);
    expect(isOwnStorageUrl(OK, undefined)).toBe(false);
    expect(isOwnStorageUrl(`javascript:alert(1)//${OK}`, BASE)).toBe(false);
  });
});
