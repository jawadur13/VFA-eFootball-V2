"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronLeft, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { useScreenTitle } from "./screen-title";
import { parentPath, titleForPath } from "./titles";
import { HISTORY_STACK_KEY, canGoBack, nextStack, readStack } from "./history-stack";

function session(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * Keeps the per-tab stack of VFA pages current, so Back can tell an in-app
 * page from another site behind this one. A popstate marks the next pathname
 * change as a back/forward traversal rather than a new page.
 */
function useHistoryStack(pathname: string) {
  const traversal = useRef(false);

  useEffect(() => {
    const onPop = () => {
      traversal.current = true;
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    const storage = session();
    const next = nextStack(readStack(storage), pathname, traversal.current);
    traversal.current = false;
    try {
      storage?.setItem(HISTORY_STACK_KEY, JSON.stringify(next));
    } catch {
      // Storage full or blocked: Back falls back to the parent path.
    }
  }, [pathname]);
}

/**
 * The installed app's top bar (spec §4.3): the screen title, Back on any
 * screen below a tab, and Search. `app:` only — the website keeps its header.
 *
 * Back goes back in history when the previous page is a VFA page, and
 * otherwise up to the screen's parent, so a screen opened from a link or a
 * shortcut still has somewhere to go.
 */
export function AppBar() {
  const pathname = usePathname();
  const router = useRouter();
  const named = useScreenTitle(pathname);
  const title = named ?? titleForPath(pathname);
  const parent = parentPath(pathname);
  useHistoryStack(pathname);

  const goBack = () => {
    if (canGoBack(readStack(session()), window.history.length)) router.back();
    else router.push(parent ?? "/");
  };

  return (
    <header className="sticky top-0 z-40 hidden border-b border-border bg-bg/95 pt-safe backdrop-blur app:block">
      <div className="flex h-14 items-center gap-1 px-1.5">
        {parent ? (
          <button
            type="button"
            onClick={goBack}
            aria-label="Back"
            className="grid size-11 shrink-0 place-items-center rounded-full text-fg transition-colors hover:bg-bg-elev focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <ChevronLeft className="size-6" aria-hidden="true" />
          </button>
        ) : null}
        <p
          className={cn(
            "min-w-0 flex-1 truncate text-subtitle font-display text-fg",
            !parent && "pl-2.5",
          )}
        >
          {title}
        </p>
        <Link
          href="/search"
          aria-label="Search"
          aria-current={pathname === "/search" ? "page" : undefined}
          className="grid size-11 shrink-0 place-items-center rounded-full text-fg-muted transition-colors hover:bg-bg-elev hover:text-fg focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <Search className="size-5" aria-hidden="true" />
        </Link>
      </div>
    </header>
  );
}

/** Holds the bar's place while the pathname is not yet known. */
export function AppBarFallback() {
  return (
    <div aria-hidden="true" className="hidden border-b border-border bg-bg pt-safe app:block">
      <div className="h-14" />
    </div>
  );
}
