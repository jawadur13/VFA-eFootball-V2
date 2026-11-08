"use client";

import { useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { MOTION, screenMotion } from "./screen-motion";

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
export function ScreenTransition() {
  const pathname = usePathname();
  const previous = useRef<string | null>(null);

  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = pathname;
    if (document.documentElement.dataset.shell !== "app") return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const motion = screenMotion(from, pathname);
    if (motion === "none") return;
    const main = document.getElementById("main");
    if (!main || typeof main.animate !== "function") return;
    const { keyframes, duration, easing } = MOTION[motion];
    main.getAnimations().forEach((a) => a.cancel());
    main.animate(keyframes, { duration, easing });
  }, [pathname]);

  return null;
}
