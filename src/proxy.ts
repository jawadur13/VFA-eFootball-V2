import type { NextRequest } from "next/server";
import { updateSession } from "@/utils/supabase/middleware";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  /*
    All paths except static assets, image optimization — and the assistant.

    `/api/chat` is excluded because `updateSession` calls Supabase Auth on every
    request that reaches it, and the chat route has no user, reads nothing
    behind RLS and takes no authenticated action. That round trip would be pure
    added latency in front of a response whose entire design is about getting
    the first word out quickly, bought in exchange for a session that nothing
    downstream ever looks at.

    The same goes for the files crawlers and the platform fetch — the sitemap,
    robots, the web manifest, the keep-alive cron and the generated share and
    app icons. Even on the paths that remain, `updateSession` skips the Auth
    call for a public page when there is no `sb-` cookie.
  */
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|sitemap\\.xml|robots\\.txt|manifest\\.webmanifest|logos|api/chat|api/keep-alive|(?:.*/)?(?:opengraph|twitter)-image[^/]*$|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
