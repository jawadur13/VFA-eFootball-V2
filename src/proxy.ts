import type { NextRequest } from "next/server";
import { updateSession } from "@/utils/supabase/middleware";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

/*
  Only the paths that need a session: /admin, /dashboard, /login and /more,
  with anything under them.

  Next 16 runs the proxy on the Node.js runtime, and Vercel runs it before its
  cache and bills it as Fluid compute. Matching every path meant every public
  page view, every link prefetch and every crawler request started a function,
  even when the page itself came from the CDN. That used Active CPU on requests
  that need no server at all (docs/18, "CPU").

  Public pages read no session on the server, with one exception: the app's
  More tab (`/more`) shows the account rows from `getActor()`. It stays matched,
  so an expired token is refreshed here, where the new cookies can be written,
  and not inside a Server Component, where they cannot. Elsewhere a signed-in
  manager's browser refreshes its own session. The admin and dashboard pages still check
  the role themselves, so the proxy stays a second line of defence there.

  Prefetches are skipped too: a prefetch only fetches the page, and the real
  navigation that follows goes through the proxy.

  Next reads `config` at build time, so it must stay a plain literal.
*/
export const config = {
  matcher: [
    {
      source: "/(admin|dashboard|login|more)(/.*)?",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
