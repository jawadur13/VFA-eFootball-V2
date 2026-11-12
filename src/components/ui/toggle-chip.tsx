"use client";
import type { ReactNode } from "react";
import { fadeStyle, useScrollRow } from "./use-scroll-row";

export type ChipOption<T extends string> = { value: T; label: ReactNode; count?: number };

/*
 * One static string per state: tailwind-merge drops the custom text-small size
 * when a text colour follows it, so these never go through cn().
 */
const CHIP = "min-h-11 shrink-0 whitespace-nowrap rounded-md border px-3 text-small";
const ON = `${CHIP} border-accent-blue bg-bg-hover text-fg`;
const OFF = `${CHIP} border-border text-fg-muted`;
/** An unpressed chip's look, for chip-shaped links (JumpChips). */
export const CHIP_OFF = OFF;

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
  // Fade and reveal-on-mount, shared with tab rows. A wrapping row never
  // overflows, so outside scroll mode the fade is simply never applied.
  const { ref, fade, measure } = useScrollRow<HTMLDivElement>('[aria-pressed="true"]');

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
      style={scroll ? fadeStyle(fade) : undefined}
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
