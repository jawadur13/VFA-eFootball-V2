"use client";

import { useEffect } from "react";
import "./globals.css";

/*
  Replaces the root layout when it is the layout that fails, so it carries its
  own <html> and <body> and pulls in the global styles itself. Next 16.2 gives
  error boundaries `unstable_retry` (re-fetch and re-render) in place of `reset`.
*/
export default function GlobalError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-bg text-fg-body">
        <title>Something went wrong — VFA</title>
        <main className="flex min-h-svh flex-col items-center justify-center gap-4 px-4 py-16 text-center">
          <div className="flex flex-col gap-1">
            <h1 className="text-title font-display text-fg">
              Something went wrong
            </h1>
            <p className="max-w-md text-fg-muted">
              The page failed to load. Try again, and if it keeps happening
              come back in a few minutes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => unstable_retry()}
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-5 text-body font-medium text-primary-foreground"
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
