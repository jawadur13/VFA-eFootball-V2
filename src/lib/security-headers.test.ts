import { describe, expect, it } from "vitest";
import { buildCsp, securityHeaders } from "./security-headers";

const URL_ = "https://codumhpwmlmweptbessv.supabase.co";

describe("security headers", () => {
  it("lists the Supabase host for images and sockets", () => {
    const csp = buildCsp(`${URL_}/`);
    expect(csp).toContain(`img-src 'self' data: blob: ${URL_}`);
    expect(csp).toContain(`connect-src 'self' ${URL_} wss://codumhpwmlmweptbessv.supabase.co`);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("frame-src https://www.youtube-nocookie.com");
  });
  it("survives a missing Supabase URL", () => {
    expect(buildCsp(undefined)).toContain("img-src 'self' data: blob:");
  });
  it("sends the CSP report-only and enforces the rest", () => {
    const h = Object.fromEntries(securityHeaders(URL_).map((x) => [x.key, x.value]));
    expect(h["Content-Security-Policy"]).toBeUndefined();
    expect(h["Content-Security-Policy-Report-Only"]).toContain("default-src 'self'");
    expect(h["X-Frame-Options"]).toBe("DENY");
    expect(h["X-Content-Type-Options"]).toBe("nosniff");
    expect(h["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["Permissions-Policy"]).toBe("camera=(), microphone=(), geolocation=()");
  });
});
