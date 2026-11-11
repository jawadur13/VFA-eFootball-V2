"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronLeft, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { useScreenBack, useScreenTitle } from "./screen-title";
import { Tr } from "@/components/public/tr";
import { focusSiteSearch } from "@/components/public/search-shortcut";
import { parentPath, titleForPath } from "./titles";
import {
  HISTORY_STACK_KEY,
  backStep,
  initialStack,
  nextStack,
  readStack,
} from "./history-stack";

function session(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function writeStack(storage: Storage | null, stack: string[]) {
  try {
    storage?.setItem(HISTORY_STACK_KEY, JSON.stringify(stack));
  } catch {
    // Storage full or blocked: Back falls back to the parent path.
  }
}

/** Once per document: the first pathname seen decides whether to start a new stack. */
let documentStarted = false;

function startingStack(storage: Storage | null): string[] {
  const stored = readStack(storage);
  if (documentStarted) return stored;
  documentStarted = true;
  let referrerSameOrigin = false;
  try {
    referrerSameOrigin = !!document.referrer && new URL(document.referrer).origin === location.origin;
  } catch {
    // An unparsable referrer is not ours.
  }
  const entry = performance.getEntriesByType?.("navigation")[0] as
    | PerformanceNavigationTiming
    | undefined;
  return initialStack(stored, { navigationType: entry?.type, referrerSameOrigin });
}

/*
  Where the last back/forward traversal landed. Module state, not a ref: the
  bar sits under a Suspense boundary and can remount during a navigation, and
  a ref (and a listener added in its effect) would miss the popstate.
*/
let poppedTo: string | null = null;
let listening = false;

function listenForTraversals() {
  if (listening) return;
  listening = true;
  /*
    The Navigation API announces a traversal before the URL changes, so it is
    marked before the router re-renders. popstate is the fallback where the
    API is missing; it can arrive after the router has already handled it.
  */
  const nav = (window as Window & { navigation?: EventTarget }).navigation;
  if (nav) {
    nav.addEventListener("navigate", (event) => {
      const e = event as Event & { navigationType?: string; destination?: { url: string } };
      if (e.navigationType === "traverse" && e.destination) {
        poppedTo = new URL(e.destination.url).pathname;
      }
    });
    return;
  }
  window.addEventListener("popstate", () => {
    poppedTo = location.pathname;
  });
}

/**
 * Keeps the per-tab stack of VFA pages current, so Back can tell an in-app
 * page from another site behind this one.
 *
 * A popstate records the path it landed on. The next pathname change counts
 * as a back/forward traversal only if it is to that path, so a popstate that
 * doesn't change the pathname (a query or hash step) can't mislabel a later
 * ordinary navigation. The app bar's own Back also pops the stack itself
 * before going back, so it never depends on the event's timing.
 */
function useHistoryStack(pathname: string) {
  useEffect(() => {
    listenForTraversals();
    const storage = session();
    const traversal = poppedTo === pathname;
    poppedTo = null;
    writeStack(storage, nextStack(startingStack(storage), pathname, traversal));
  }, [pathname]);
}

/**
 * The installed app's top bar (spec §4.3): the screen title, Back on any
 * screen below a tab, and Search. `app:` only — the website keeps its header.
 *
 * Back goes back in history when the previous page is a VFA page. Otherwise
 * it *replaces* the screen with its parent, so a screen opened from a link or
 * a shortcut still has somewhere to go, and pressing Back again keeps
 * climbing rather than bouncing back to the deep link.
 */
export function AppBar() {
  const pathname = usePathname();
  const router = useRouter();
  const named = useScreenTitle(pathname);
  const title = named ?? titleForPath(pathname);
  const parent = useScreenBack(pathname) ?? parentPath(pathname);
  useHistoryStack(pathname);

  const goBack = () => {
    const storage = session();
    const step = backStep(readStack(storage), pathname, window.history.length, parent);
    if (step === null) return;
    if (step.type === "back") {
      writeStack(storage, readStack(storage).slice(0, -1));
      router.back();
      return;
    }
    writeStack(storage, step.stack);
    router.replace(step.href);
  };

  return (
    <header className="sticky top-0 z-40 hidden border-b border-border bg-bg/95 pt-safe backdrop-blur app:block">
      <div className="flex h-(--app-bar-h) items-center gap-1 px-1.5">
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
          <Tr en={title} />
        </p>
        <Link
          href="/search"
          aria-label="Search"
          aria-current={pathname === "/search" ? "page" : undefined}
          onClick={(event) => {
            // Already on /search: put the cursor in its box rather than
            // reloading the page and losing the results.
            if (pathname === "/search" && focusSiteSearch()) event.preventDefault();
          }}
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
      <div className="h-(--app-bar-h)" />
    </div>
  );
}
