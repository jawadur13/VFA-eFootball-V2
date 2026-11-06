import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/database.types";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/**
 * Refreshes the Supabase auth session on every matched request, keeps auth
 * cookies in sync, and enforces role-based route guards.
 *
 * Called from the root `src/proxy.ts` (Next.js 16 renamed `middleware` →
 * `proxy`). Do not run logic between client creation and `getUser()`.
 *
 * Guards (defense-in-depth; RLS + page-level requireX() are the real gates):
 *   /admin/*     → admin only
 *   /dashboard/* → manager only
 *   /login       → redirect away if already signed in
 */
export async function updateSession(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const needsAdmin = path.startsWith("/admin");
  const needsManager = path.startsWith("/dashboard");
  const isLogin = path === "/login";

  /*
    A public page with no Supabase auth cookie has no session to refresh and no
    guard to apply, so skip the Auth round trip. The guarded paths always go
    through it — a signed-out visitor there is sent to the login page.
  */
  const hasAuthCookie = request.cookies.getAll().some((c) => c.name.startsWith("sb-"));
  if (!hasAuthCookie && !(needsAdmin || needsManager || isLogin)) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient<Database>(supabaseUrl!, supabaseKey!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
      },
    },
  });

  // IMPORTANT: refresh the session. Do not remove — without this call
  // sessions may be terminated unexpectedly on the server.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Not signed in and hitting a protected area → login.
  if (!user && (needsAdmin || needsManager)) {
    return redirectTo(request, "/login");
  }

  if (user && (needsAdmin || needsManager || isLogin)) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();
    const role = profile?.role;

    if (isLogin) {
      return redirectTo(request, role === "admin" ? "/admin" : "/dashboard");
    }
    if (needsAdmin && role !== "admin") {
      return redirectTo(request, role === "manager" ? "/dashboard" : "/login");
    }
    if (needsManager && role !== "manager") {
      return redirectTo(request, role === "admin" ? "/admin" : "/login");
    }
  }

  return supabaseResponse;
}

function redirectTo(request: NextRequest, pathname: string) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  return NextResponse.redirect(url);
}
