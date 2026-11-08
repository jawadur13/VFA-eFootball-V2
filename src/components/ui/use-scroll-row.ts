"use client";

import * as React from "react";
import { needsFade, revealScrollLeft } from "./toggle-chip.logic";

/** Right-edge fade for a row with more to scroll to (same as ChipGroup's). */
const SCROLL_FADE = "linear-gradient(to right, black calc(100% - 2.5rem), transparent)";

/** The row's style: the caller's, plus the fade while it applies. */
export function fadeStyle(fade: boolean, base?: React.CSSProperties): React.CSSProperties | undefined {
  return fade ? { maskImage: SCROLL_FADE, WebkitMaskImage: SCROLL_FADE, ...base } : base;
}

/**
 * A one-line row that scrolls sideways. Attach `ref` to the row and call
 * `measure` on scroll; `fade` (for `fadeStyle`) says whether there is more to
 * scroll to. The item matching `activeSelector` is brought into view on mount
 * by setting `scrollLeft`, so the page itself never jumps. The geometry is
 * ChipGroup's, from the same helpers.
 *
 * The row needs `position: relative`, so an item's `offsetLeft` is measured
 * from the row.
 */
export function useScrollRow<T extends HTMLElement>(activeSelector: string) {
  const ref = React.useRef<T>(null);
  const [fade, setFade] = React.useState(false);

  const measure = React.useCallback(() => {
    const el = ref.current;
    if (el) setFade(needsFade(el));
  }, []);

  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const active = el.querySelector<HTMLElement>(activeSelector);
    if (active) {
      el.scrollLeft = revealScrollLeft({ left: active.offsetLeft, width: active.offsetWidth }, el, 40);
    }
    // A ResizeObserver reports every observed box once when it starts, after
    // layout and before paint, so that first report is the first measurement:
    // an overflowing row never shows a frame without its fade. The items are
    // observed too, because a label (a count) can grow without the row
    // resizing once the row is full width; items added later are picked up
    // by the MutationObserver.
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    for (const child of Array.from(el.children)) ro.observe(child);
    const mo = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of Array.from(record.addedNodes)) {
          if (node instanceof Element) ro.observe(node);
        }
      }
      measure();
    });
    mo.observe(el, { childList: true });
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount only, by design
  }, []);

  return { ref, fade, measure };
}
