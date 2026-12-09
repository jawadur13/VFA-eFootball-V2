import type { NextRequest } from "next/server";
import { updateSession } from "@/utils/supabase/middleware";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

/*
  Only the paths that need a session: /admin, /dashboard and /login, with
  anything under them.

  Next 16 runs the proxy on the Node.js runtime, and Vercel runs it before its
  cache and bills it as Fluid compute. Matching every path meant every public
  page view, every link prefetch and every crawler request started a function,
  even when the page itself came from the CDN. That used Active CPU on requests
  that need no server at all (docs/18, "CPU").

  Public pages read no session on the server: `cookies()` is only read in
  `src/server/db.ts`, by the admin and dashboard clients. A signed-in manager's
  browser refreshes its own session. The admin and dashboard pages still check
  the role themselves, so the proxy stays a second line of defence there.

  Prefetches are skipped too: a prefetch only fetches the page, and the real
  navigation that follows goes through the proxy.

  Next reads `config` at build time, so it must stay a plain literal.
*/
export const config = {
  matcher: [
    {
      source: "/(admin|dashboard|login)(/.*)?",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
