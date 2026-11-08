"use client";
import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { needsFade, revealScrollLeft } from "./toggle-chip.logic";

export type ChipOption<T extends string> = { value: T; label: ReactNode; count?: number };

/*
 * One static string per state: tailwind-merge drops the custom text-small size
 * when a text colour follows it, so these never go through cn().
 */
const CHIP = "min-h-11 shrink-0 whitespace-nowrap rounded-md border px-3 text-small";
const ON = `${CHIP} border-gold bg-bg-hover text-fg`;
const OFF = `${CHIP} border-border text-fg-muted`;
const FADE = "linear-gradient(to right, black calc(100% - 2.5rem), transparent)";

/**
 * A single-choice filter row of toggle chips (aria-pressed buttons in a
 * labelled group). `allLabel` adds an "All" chip whose value is null.
 *
 * `scroll` keeps it to one row that scrolls sideways: it fades at the right
 * edge only while there is more to scroll to, and brings the active chip into
 * view on mount. Without it the chips wrap.
 */
export function ChipGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  scroll = false,
  allLabel,
  allCount,
  formatCount = String,
  className,
}: {
  label: string;
  options: ChipOption<T>[];
  value: T | null;
  onChange: (value: T | null) => void;
  scroll?: boolean;
  allLabel?: ReactNode;
  /** Count shown on the "All" chip. */
  allCount?: number;
  /** How counts are written, e.g. Bangla digits. */
  formatCount?: (n: number) => string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [fade, setFade] = useState(false);

  const measure = useCallback(() => {
    const el = ref.current;
    if (el) setFade(needsFade(el));
  }, []);

  // Layout effect: the first measurement lands before paint, so an overflowing
  // row never shows a frame without its fade.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!scroll || !el) return;
    // Mount only: reveal the chip that starts active, without moving the page.
    const active = el.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (active) el.scrollLeft = revealScrollLeft({ left: active.offsetLeft, width: active.offsetWidth }, el, 40);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount only, by design
  }, [scroll]);

  // Chip labels (counts) can change width without resizing the row. Keyed on
  // the content, not the array identity, which is new on every parent render.
  const contentKey = `${options.length}|${options.map((o) => `${o.value}:${typeof o.label === "string" ? o.label : ""}:${o.count ?? ""}`).join(",")}|${allCount ?? ""}`;
  useLayoutEffect(() => {
    if (scroll) measure();
  }, [scroll, contentKey, measure]);

  const chip = (v: T | null, text: ReactNode, count: number | undefined) => (
    <button key={v ?? "__all__"} type="button" aria-pressed={value === v} onClick={() => onChange(v)} className={value === v ? ON : OFF}>
      {text}
      {count !== undefined ? <span className="tabular-nums"> {formatCount(count)}</span> : null}
    </button>
  );

  return (
    <div
      ref={ref}
      role="group"
      aria-label={label}
      onScroll={scroll ? measure : undefined}
      style={scroll && fade ? { maskImage: FADE, WebkitMaskImage: FADE } : undefined}
      // In scroll mode the row clips, so it pads itself (and pulls back with a
      // negative margin) to leave room for the 2px+2px focus outline.
      className={`${
        scroll ? "relative -m-1 flex flex-nowrap gap-2 overflow-x-auto p-1 no-scrollbar" : "flex flex-wrap gap-2"
      } ${className ?? ""}`}
    >
      {allLabel !== undefined ? chip(null, allLabel, allCount) : null}
      {options.map((o) => chip(o.value, o.label, o.count))}
    </div>
  );
}
