"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { beginTransition, endTransition } from "@/lib/navigation-store";

/**
 * `router.push` / `router.replace` inside a transition, reported to the
 * navigation store.
 *
 * `pending` is for the control that started it (a spinner in the dropdown that
 * was changed); the store is for everything else (the top bar, and the dimmed
 * results). Wrapping the call is what makes React keep the old page on screen,
 * interactive, until the new one is ready rather than tearing it down.
 */
export function useNavigate() {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();

  React.useEffect(() => {
    if (!pending) return;
    beginTransition();
    return () => endTransition();
  }, [pending]);

  const navigate = React.useCallback(
    (href: string, options: { replace?: boolean; scroll?: boolean } = {}) => {
      startTransition(() => {
        const { replace = false, scroll } = options;
        if (replace) router.replace(href, { scroll });
        else router.push(href, { scroll });
      });
    },
    [router],
  );

  return { navigate, pending };
}
