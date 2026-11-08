"use client";

import { useEffect } from "react";
import { movedTooFar, pressable } from "./press";

const TARGETS = "button, a[href], [role=button], [role=tab]";

/** The shortest time a press shows, so a quick tap is still seen. */
const MIN_MS = 120;

/*
  The pressed state, for the app shell only (spec §4.3 Touch feedback).

  Why not plain `:active`: the rule must not scale a whole card, and CSS
  can't ask an element how wide it is. So a pointerdown marks the nearest
  button / link with `data-pressed` when it is a button-sized thing (≤480px
  wide, ≤120px tall, not disabled, not `data-no-press`), and globals.css
  draws the scale and the tint. It is cleared on release, on cancel (the browser took the touch for a
  scroll) and once the finger has moved off as a scroll would.

  One set of listeners on the document, so it covers every page and portal.
  Inert outside `data-shell="app"`: the website keeps its own hover states.
*/
export function PressFeedback() {
  useEffect(() => {
    let pressed: Element | null = null;
    let startX = 0;
    let startY = 0;
    let pressedAt = 0;

    const release = () => {
      pressed?.removeAttribute("data-pressed");
      pressed = null;
    };
    /* A quick tap still shows the press: it is held for at least MIN_MS. */
    const lift = () => {
      const el = pressed;
      if (!el) return;
      pressed = null;
      const left = MIN_MS - (performance.now() - pressedAt);
      if (left <= 0) el.removeAttribute("data-pressed");
      else setTimeout(() => el.removeAttribute("data-pressed"), left);
    };

    const onDown = (e: PointerEvent) => {
      release();
      if (!e.isPrimary || e.button !== 0) return;
      if (document.documentElement.dataset.shell !== "app") return;
      const el = (e.target as Element | null)?.closest?.(TARGETS) ?? null;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const ok = pressable({
        width: rect.width,
        height: rect.height,
        disabled:
          el.matches(":disabled") || el.getAttribute("aria-disabled") === "true",
        noPress: el.closest("[data-no-press]") !== null,
      });
      if (!ok) return;
      pressed = el;
      startX = e.clientX;
      startY = e.clientY;
      pressedAt = performance.now();
      // Kept after release, so the scale eases back out as well as in
      // (globals.css gives only these elements the press transition).
      el.setAttribute("data-press-target", "");
      el.setAttribute("data-pressed", "");
    };

    const onMove = (e: PointerEvent) => {
      if (pressed && e.isPrimary && movedTooFar(e.clientX - startX, e.clientY - startY)) release();
    };

    document.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerup", lift, { passive: true });
    document.addEventListener("pointercancel", release, { passive: true });
    window.addEventListener("scroll", release, { passive: true, capture: true });
    window.addEventListener("blur", release);
    return () => {
      release();
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", lift);
      document.removeEventListener("pointercancel", release);
      window.removeEventListener("scroll", release, { capture: true });
      window.removeEventListener("blur", release);
    };
  }, []);

  return null;
}
