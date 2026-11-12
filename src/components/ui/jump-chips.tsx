"use client";

import { useTr } from "@/components/public/tr";
import { CHIP_OFF } from "./toggle-chip";
import { fadeStyle, useScrollRow } from "./use-scroll-row";

export type JumpTarget = { id: string; label: string };

const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * "Jump to" chips: one sideways-scrolling row of in-page links (ChipGroup's
 * look and scroll row, but links, not toggles — they move you, they do not
 * filter). Each is a real `#anchor`, so it works without script and opens in
 * a new tab; with script the page scrolls (instantly under reduced motion),
 * the target's `<details data-jump-open>` opens when `openDetails` (and no
 * other — a club season's squad stays shut), and keyboard focus
 * moves to the target's heading, so the next Tab continues from there.
 *
 * Targets need `scroll-margin-top` clear of the sticky header (`JUMP_TARGET`,
 * in jump-chips.logic.ts: a constant from this client module would reach a
 * server component as a client reference, not a string).
 */
export function JumpChips({
  label,
  targets,
  openDetails = false,
  className,
}: {
  /** The row's accessible name, in English (translated here). */
  label: string;
  targets: JumpTarget[];
  openDetails?: boolean;
  className?: string;
}) {
  const t = useTr();
  const { ref, fade, measure } = useScrollRow<HTMLDivElement>("a:first-child");
  if (targets.length < 2) return null;

  const jump = (event: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    const target = document.getElementById(id);
    if (!target || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    if (openDetails) {
      const details = target.querySelector<HTMLDetailsElement>("details[data-jump-open]");
      if (details) details.open = true;
    }
    target.scrollIntoView({ block: "start", behavior: reduceMotion() ? "auto" : "smooth" });
    const heading = target.querySelector<HTMLElement>("h2, h3") ?? target;
    if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
  };

  return (
    <nav aria-label={t(label)} className={className}>
      <div
        ref={ref}
        onScroll={measure}
        style={fadeStyle(fade)}
        className="relative -m-1 flex flex-nowrap gap-2 overflow-x-auto p-1 no-scrollbar"
      >
        {targets.map((target) => (
          <a
            key={target.id}
            href={`#${target.id}`}
            onClick={(e) => jump(e, target.id)}
            className={`${CHIP_OFF} inline-flex items-center hover:bg-bg-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`}
          >
            {target.label}
          </a>
        ))}
      </div>
    </nav>
  );
}
