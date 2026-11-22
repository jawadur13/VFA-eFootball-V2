"use client";

import type { ReactNode } from "react";
import { useI18n } from "../i18n/context";
import { useInView, useTween } from "../hooks/motion";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const [ref, inView] = useInView<HTMLDivElement>(0.12);
  return (
    <div
      ref={ref}
      className={cx("reveal", inView && "is-in", className)}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
}

/** A number that eases between values, printed in the active language's digits. */
export function Num({ value, className }: { value: number; className?: string }) {
  const { n } = useI18n();
  const v = useTween(value);
  return <span className={cx("tnum", className)}>{n(v)}</span>;
}

export function CR({ className }: { className?: string }) {
  return <span className={cx("ml-1 text-[length:max(0.55em,13px)] font-semibold tracking-wide", className)}>CR</span>;
}

export function SectionHead({
  kicker,
  title,
  lead,
  className,
}: {
  kicker: string;
  title: string;
  lead?: string;
  className?: string;
}) {
  return (
    <Reveal className={cx("max-w-2xl", className)}>
      <p className="kicker">{kicker}</p>
      <h2 className="display mt-3 text-3xl font-bold sm:text-4xl">{title}</h2>
      {lead && <p className="mt-4 text-base text-fg-muted sm:text-lg">{lead}</p>}
    </Reveal>
  );
}

/**
 * The 100 CR bar. Segments use flex-grow so they animate smoothly between states.
 * spent + auction + protected always equals 100.
 */
export function BudgetBar({
  auction,
  protectedCr,
  spent,
  cut = 0,
  size = "md",
  active,
  onHover,
  labels = true,
}: {
  auction: number;
  protectedCr: number;
  spent: number;
  cut?: number;
  size?: "sm" | "md" | "lg";
  active?: "auction" | "protected" | null;
  onHover?: (k: "auction" | "protected" | null) => void;
  labels?: boolean;
}) {
  const { t, n } = useI18n();
  const h = size === "lg" ? "h-16 sm:h-20" : size === "md" ? "h-10" : "h-3";
  const seg = (k: "auction" | "protected") =>
    onHover
      ? {
          onMouseEnter: () => onHover(k),
          onFocus: () => onHover(k),
          onClick: () => onHover(k),
          role: "button" as const,
          tabIndex: 0,
          "aria-pressed": active === k,
        }
      : {};
  const dim = (k: "auction" | "protected") => active && active !== k && "opacity-45";
  return (
    <div
      className={cx("flex w-full gap-[3px] overflow-hidden rounded-lg", h)}
      role={onHover ? "group" : "img"}
      aria-label={`${cut ? `${t.sim.barCut} ${n(cut)} CR · ` : ""}${t.sim.barSpent} ${n(spent)} CR · ${t.sim.barAuction} ${n(auction)} CR · ${t.sim.barProtected} ${n(protectedCr)} CR`}
    >
      <div
        className="seg flex items-center overflow-hidden rounded-sm bg-auc-keep"
        style={{ flexGrow: cut, flexBasis: 0, minWidth: cut ? 3 : 0 }}
      >
        {labels && size !== "sm" && cut >= 6 && (
          <span className="display truncate px-2 text-[13px] font-bold text-bg">−{n(cut)}</span>
        )}
      </div>
      <div className="seg hatch rounded-sm" style={{ flexGrow: spent, flexBasis: 0, minWidth: spent ? 3 : 0 }} />
      <div
        {...seg("auction")}
        className={cx(
          "seg relative flex items-center overflow-hidden rounded-sm bg-accent-blue text-bg",
          onHover && "cursor-pointer",
          dim("auction"),
        )}
        style={{ flexGrow: auction, flexBasis: 0, minWidth: auction ? 3 : 0 }}
      >
        {labels && size !== "sm" && auction >= 8 && (
          <span className="display truncate px-3 text-sm font-bold text-bg sm:text-base">
            {n(auction)} CR
          </span>
        )}
      </div>
      <div
        {...seg("protected")}
        className={cx(
          "seg relative flex items-center overflow-hidden rounded-sm bg-success text-bg",
          onHover && "cursor-pointer",
          dim("protected"),
        )}
        style={{ flexGrow: protectedCr, flexBasis: 0, minWidth: protectedCr ? 3 : 0 }}
      >
        {/* slot ticks: one per protected CR */}
        {size !== "sm" && (
          <span
            aria-hidden
            className="absolute inset-0"
            style={{
              backgroundImage: "linear-gradient(90deg, color-mix(in srgb, var(--bg) 35%, transparent) 1px, transparent 1px)",
              backgroundSize: `${100 / Math.max(protectedCr, 1)}% 100%`,
            }}
          />
        )}
        {labels && size !== "sm" && protectedCr >= 8 && (
          <span className="display relative truncate px-3 text-sm font-bold text-bg sm:text-base">
            {n(protectedCr)} CR
          </span>
        )}
      </div>
    </div>
  );
}

export function Legend({ items }: { items: { color: string; label: string; hatch?: boolean }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-fg-subtle">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-2">
          <span className={cx("h-2.5 w-2.5 rounded-sm", i.hatch && "hatch")} style={i.hatch ? undefined : { background: i.color }} />
          {i.label}
        </li>
      ))}
    </ul>
  );
}
