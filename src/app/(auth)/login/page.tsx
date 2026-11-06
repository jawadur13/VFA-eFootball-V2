import Image from "next/image";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LoginForm } from "./login-form";

export const metadata = {
  title: "Sign in — VFA",
  robots: { index: false, follow: false },
};

/**
 * Deliberately reads nothing about the request, so the page is static.
 *
 * Bouncing an already signed-in visitor to their own area is the proxy's job
 * (src/utils/supabase/middleware.ts) — doing it here as well made the login
 * page wait on a session lookup for no gain.
 */
export default function LoginPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-12 sm:px-6 sm:py-16">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <Image
            src="/logos/VFA_logo.webp"
            alt="VFA logo"
            width={64}
            height={64}
            priority
            className="mb-2"
          />
          <CardTitle className="font-display text-2xl">
            <h1>Virtual Football Alliance</h1>
          </CardTitle>
          <CardDescription>Sign in to manage the platform</CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm />
        </CardContent>
      </Card>
      {/*
        The way out.

        This route sits in `(auth)`, which has no layout, so there is no nav and
        no footer — and until this link there was not a single anchor on the
        page. Anyone who reached /login without an account, or changed their
        mind, had the back button and nothing else.
      */}
      <Link
        href="/"
        className="text-small text-fg-muted transition-colors hover:text-fg"
      >
        ← Back to the site
      </Link>
    </main>
  );
}
