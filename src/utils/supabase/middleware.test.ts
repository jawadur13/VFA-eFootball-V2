import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * The proxy's redirect matrix: (path, who is asking) -> where they land.
 * Supabase is replaced by a stub that answers with the session under test.
 */
type Session = "anon" | "admin" | "manager" | "viewer" | "no-profile";
let session: Session = "anon";

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({
    auth: {
      getUser: async () => ({
        data: { user: session === "anon" ? null : { id: "u1" } },
      }),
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
