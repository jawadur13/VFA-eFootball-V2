"use client";

import { useLayoutEffect } from "react";
import { usePathname } from "next/navigation";
import { MOTION, screenMotion, type Traversal } from "./screen-motion";

/*
  Screen transitions for the app shell (spec §4.3 Motion): the new screen
  slides in from the right when going deeper, from the left when coming back
  up, and fades in on a tab switch. The app bar and the tab bar sit outside
  `#main` and stay put, the way a native app's chrome does.

  Ruling (Task 3D): not React's <ViewTransition>. In Next 16.2 it needs
  `experimental.viewTransition`, documented as experimental, and the
  direction would have to be tagged on every <Link> (`transitionTypes`)
  across files this shell doesn't own, with the flag reaching the website,
  the dashboard and the admin too. This plays the same decision with the
  Web Animations API on the incoming screen only:
  - progressive: no `Element.animate`, no motion;
  - opacity and transform only, so it is never a layout shift (CLS);
  - started in a layout effect, before the new screen is painted, so it
    can't flash in at full opacity first;
  - nothing at all with reduced motion, on the first screen, or on the website.
*/
/*
  The screen shown before this one. Module state, not a ref: this sits under
  a Suspense boundary that can remount during a navigation (the app bar hit
  the same thing), and a remounted ref would forget where it came from.
*/
let shownPath: string | null = null;

/*
  A back / forward traversal in flight: where it lands and which way it went.
  The Navigation API says so before the router re-renders. Without it, a
  popstate is taken as a back step (by far the common one).
*/
let traversed: { to: string; dir: Exclude<Traversal, null> } | null = null;
let listening = false;

function listenForTraversals() {
  if (listening) return;
  listening = true;
  type Entry = { index: number };
  const nav = (window as Window & { navigation?: EventTarget & { currentEntry?: Entry | null } }).navigation;
  if (nav) {
    nav.addEventListener("navigate", (event) => {
      const e = event as Event & { navigationType?: string; destination?: { url: string; index: number } };
      // Any other navigation supersedes a traversal that never landed.
      if (e.navigationType !== "traverse" || !e.destination) {
        traversed = null;
        return;
      }
      const to = new URL(e.destination.url).pathname;
      // A query- or hash-only step changes no screen and runs no effect, so
      // recording it would leave a stale record for a later navigation.
      if (to === location.pathname) {
        traversed = null;
        return;
      }
      const here = nav.currentEntry?.index ?? -1;
      traversed = { to, dir: e.destination.index < here ? "back" : "forward" };
    });
    return;
  }
  // popstate fires after the URL changed, so it can't compare paths itself;
  // the effect only uses the record if it lands on this pathname, and the
  // next effect run always clears it.
  window.addEventListener("popstate", () => {
    traversed = { to: location.pathname, dir: "back" };
  });
}

/**
 * Mounted in the public layout only: the app shell's screens. The dashboard
 * and admin are tools with their own navigation and get no motion.
 */
export function ScreenTransition() {
  const pathname = usePathname();

  useLayoutEffect(() => {
    listenForTraversals();
    const from = shownPath;
    shownPath = pathname;
    const traversal = traversed?.to === pathname ? traversed.dir : null;
    traversed = null;
    if (document.documentElement.dataset.shell !== "app") return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const motion = screenMotion(from, pathname, traversal);
    if (motion === "none") return;
    const main = document.getElementById("main");
    if (!main || typeof main.animate !== "function") return;
    const { keyframes, duration, easing } = MOTION[motion];
    main.getAnimations().forEach((a) => a.cancel());
    main.animate(keyframes, { duration, easing });
  }, [pathname]);

  return null;
}
