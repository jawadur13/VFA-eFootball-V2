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
  */
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|sitemap\\.xml|robots\\.txt|manifest\\.webmanifest|logos|api/chat|api/keep-alive|(?:.*/)?(?:opengraph|twitter)-image[^/]*$|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
