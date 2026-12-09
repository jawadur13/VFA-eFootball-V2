import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * The proxy's redirect matrix: (path, who is asking) -> where they land.
 * Supabase is replaced by a stub that answers with the session under test.
 */
type Session = "anon" | "admin" | "manager" | "viewer" | "no-profile";
let session: Session = "anon";
let getUserCalls = 0;

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({
    auth: {
      getUser: async () => {
        getUserCalls++;
        return {
          data: { user: session === "anon" ? null : { id: "u1" } },
        };
      },
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          single: async () => ({
            data: session === "no-profile" ? null : { role: session },
          }),
        }),
      }),
    }),
  }),
}));

import { updateSession } from "@/utils/supabase/middleware";
import { config } from "@/proxy";

async function landing(path: string, who: Session): Promise<string | null> {
  session = who;
  const res = await updateSession(
    new NextRequest(`http://localhost:3000${path}?x=1`),
  );
  const location = res.headers.get("location");
  return location ? new URL(location).pathname : null;
}

beforeEach(() => {
  session = "anon";
  getUserCalls = 0;
});

const cases: [string, Session, string | null][] = [
  // Public pages are never redirected.
  ["/", "anon", null],
  ["/", "admin", null],
  ["/matches", "manager", null],
  ["/standings", "viewer", null],
  // Protected areas bounce the signed-out to the login page.
  ["/admin", "anon", "/login"],
  ["/admin/teams", "anon", "/login"],
  ["/dashboard", "anon", "/login"],
  ["/dashboard/squad", "anon", "/login"],
  // Each role gets in to its own area.
  ["/admin", "admin", null],
  ["/admin/fixtures", "admin", null],
  ["/dashboard", "manager", null],
  ["/dashboard/squad", "manager", null],
  // And is sent home from the other one.
  ["/admin", "manager", "/dashboard"],
  ["/dashboard", "admin", "/admin"],
  // A signed-in user with no usable role goes back to log in.
  ["/admin", "viewer", "/login"],
  ["/dashboard", "viewer", "/login"],
  ["/admin", "no-profile", "/login"],
  ["/dashboard", "no-profile", "/login"],
  // The login page sends a signed-in user to their own area.
  ["/login", "anon", null],
  ["/login", "admin", "/admin"],
  ["/login", "manager", "/dashboard"],
  ["/login", "viewer", "/dashboard"],
  ["/login", "no-profile", "/dashboard"],
  // Only the exact login path counts.
  ["/login/reset", "admin", null],
];

describe("proxy redirect matrix", () => {
  it.each(cases)("%s as %s -> %s", async (path, who, expected) => {
    expect(await landing(path, who)).toBe(expected);
  });

  it("drops the query string when it redirects", async () => {
    session = "anon";
    const res = await updateSession(
      new NextRequest("http://localhost:3000/admin?next=/x"),
    );
    expect(new URL(res.headers.get("location")!).search).toBe("");
  });
});

describe("proxy skips the auth round trip when there is nothing to refresh", () => {
  const get = (path: string, cookie?: string) =>
    updateSession(
      new NextRequest(`http://localhost:3000${path}`, {
        headers: cookie ? { cookie } : {},
      }),
    );

  it("does not call getUser for a public page with no auth cookie", async () => {
    await get("/matches");
    expect(getUserCalls).toBe(0);
  });

  it("calls getUser for a public page when an sb- cookie is present", async () => {
    await get("/matches", "sb-abc-auth-token=x");
    expect(getUserCalls).toBe(1);
  });

  it("ignores cookies that are not Supabase's", async () => {
    await get("/matches", "theme=dark");
    expect(getUserCalls).toBe(0);
  });

  it.each(["/admin", "/dashboard/squad", "/login"])(
    "still calls getUser on %s without a cookie",
    async (path) => {
      await get(path);
      expect(getUserCalls).toBe(1);
    },
  );
});

describe("proxy matcher", () => {
  const [entry] = config.matcher;
  const pattern = new RegExp(`^${entry.source}$`);
  const runs = (path: string) => pattern.test(path);

  it("has one entry", () => {
    expect(config.matcher).toHaveLength(1);
  });

  // Public pages, crawler files and assets start no function at all.
  it.each([
    "/",
    "/matches",
    "/matches/0e073e72-ce7a-4a48-98e0-4623816a7113",
    "/standings",
    "/teams/iconic-fc",
    "/sitemap.xml",
    "/robots.txt",
    "/manifest.webmanifest",
    "/api/keep-alive",
    "/api/chat",
    "/teams/blaze-dominion/opengraph-image",
    "/favicon.ico",
    "/_next/static/chunks/a.js",
    "/administrator",
    "/dashboards",
    "/loginx",
    "/morex",
  ])("is skipped for %s", (path) => {
    expect(runs(path)).toBe(false);
  });

  // /more reads the session on the server (the app's account rows), so it keeps the refresh.
  it.each(["/admin", "/admin/teams", "/admin/matches/abc", "/dashboard", "/dashboard/squad", "/login", "/login/reset", "/more"])(
    "runs for %s",
    (path) => {
      expect(runs(path)).toBe(true);
    },
  );

  it("is skipped for link prefetches", () => {
    expect(entry.missing).toEqual([
      { type: "header", key: "next-router-prefetch" },
      { type: "header", key: "purpose", value: "prefetch" },
    ]);
  });
});
