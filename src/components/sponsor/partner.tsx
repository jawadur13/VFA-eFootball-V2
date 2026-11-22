"use client";

import { useRef } from "react";
import { cn } from "@/lib/utils";
import { SPONSOR, SPONSOR_REL } from "@/lib/sponsor";
import { Tr, useTr } from "@/components/public/tr";
import { useLang } from "@/lib/use-lang";
import { seasonName, tr } from "@/lib/labels-i18n";
import { CashlyMark, useRevealOnce } from "./cashly-mark";

/*
  The partner (Cashly, "Official partner") in four shapes. Every one links to
  SPONSOR.url in a new tab, marked `sponsored`. Copy lives in
  lib/labels-i18n.ts (English and Bangla); the brand name and URL stay Latin.
*/

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/**
 * The anchor every partner placement uses: Cashly's URL, a new tab, `rel`
 * "sponsored noopener", 44px on touch. Its accessible name is its visible
 * text plus "(opens in a new tab)", so what a screen reader says starts with
 * what the eye reads (WCAG 2.5.3). `newTab` overrides that suffix (the
 * auction passes its own dictionary's).
 */
export function PartnerLink({
  className,
  children,
  newTab,
  ownFocus = false,
  ref,
  ...rest
}: {
  className?: string;
  children: React.ReactNode;
  newTab?: string;
  /** The caller draws its own focus indicator (an inset ring in a list row). */
  ownFocus?: boolean;
  ref?: React.Ref<HTMLAnchorElement>;
} & Pick<React.AnchorHTMLAttributes<HTMLAnchorElement>, "tabIndex" | "aria-hidden">) {
  const t = useTr();
  return (
    <a
      {...rest}
      ref={ref}
      href={SPONSOR.url}
      target="_blank"
      rel={SPONSOR_REL}
      className={cn("pointer-coarse:min-h-11", !ownFocus && FOCUS, className)}
    >
      {children}
      <span className="sr-only"> {newTab ?? t("(opens in a new tab)")}</span>
    </a>
  );
}

const LOCKUP = {
  sm: { mark: "size-7", label: "text-small", name: "text-body", gap: "gap-2" },
  md: { mark: "size-10", label: "text-small", name: "text-subtitle", gap: "gap-3" },
  feature: { mark: "size-14", label: "text-small", name: "text-title", gap: "gap-4" },
  lg: { mark: "size-20", label: "text-subtitle", name: "text-display", gap: "gap-5" },
} as const;

/**
 * The mark and the "Cashly" wordmark, with the small "Official partner" label
 * above the name. Not a link by itself: wrap it in PartnerLink.
 * `label` replaces the label (the auction's dictionary); `extra` is a line
 * under the name (the projector's URL).
 */
export function PartnerLockup({
  size = "md",
  animate = false,
  label,
  extra,
  className,
}: {
  size?: keyof typeof LOCKUP;
  animate?: boolean;
  label?: React.ReactNode;
  extra?: React.ReactNode;
  className?: string;
}) {
  const s = LOCKUP[size];
  return (
    <span className={cn("inline-flex items-center", s.gap, className)}>
      <CashlyMark animate={animate} className={s.mark} />
      <span className="flex min-w-0 flex-col">
        <span className={cn("font-medium tracking-wide text-fg-subtle uppercase", s.label)}>
          {label ?? <Tr en={SPONSOR.label} />}
        </span>{" "}
        <span className={cn("font-semibold tracking-tight text-fg leading-tight", s.name)}>
          {SPONSOR.name}
        </span>
        {extra ? <> {extra}</> : null}
      </span>
    </span>
  );
}

/** A tiny inline mark and "Official partner: Cashly", for tight spots. */
export function PartnerBadge({ className, text }: { className?: string; text?: React.ReactNode }) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", className)}>
      <CashlyMark className="size-4" />
      <span className="truncate">{text ?? <Tr en="Official partner: {name}" vars={{ name: SPONSOR.name }} />}</span>
    </span>
  );
}

/**
 * A card that is one link: the mark, the "Official partner" label, a tagline,
 * an optional pitch line and a call to action. VFA's own surface, with
 * Cashly's gold only as the accent edge. It catches one soft shine when it
 * first scrolls into view, and again on hover with a mouse (globals.css);
 * none under reduced motion. Copy is English dictionary keys; `{name}` is
 * filled with the brand.
 */
export function PartnerCard({
  tagline = SPONSOR.tagline,
  pitch,
  cta = "Visit {name} →",
  className,
}: {
  tagline?: string;
  pitch?: string;
  cta?: string;
  className?: string;
}) {
  const ref = useRef<HTMLAnchorElement>(null);
  useRevealOnce(ref, true, 0.4);
  const vars = { name: SPONSOR.name };
  return (
    <PartnerLink
      ref={ref}
      className={cn(
        "partner-card group flex flex-col gap-3 rounded-card bg-bg-elev p-4 shadow-e1 transition-colors hover:bg-bg-hover sm:flex-row sm:items-center sm:gap-5 sm:px-5",
        // The gold edge: Cashly's colour, on VFA's card.
        "before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-cashly-gold",
        className,
      )}
    >
      <CashlyMark animate className="size-12 sm:size-14" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-small font-medium tracking-wide text-fg-subtle uppercase">
          <Tr en={SPONSOR.label} /> · <span className="normal-case">{SPONSOR.name}</span>
        </span>{" "}
        <span className="text-subtitle font-display text-fg">
          <Tr en={tagline} vars={vars} />
        </span>
        {pitch ? (
          <>
            {" "}
            <span className="text-body text-fg-muted">
              <Tr en={pitch} vars={vars} />
            </span>
          </>
        ) : null}
      </span>{" "}
      <span className="inline-flex shrink-0 items-center gap-1 text-body font-medium text-accent-blue group-hover:underline">
        <Tr en={cta} vars={vars} />
      </span>
    </PartnerLink>
  );
}

/**
 * The headline partner card (the home page): Cashly's own navy, a large mark,
 * the gold label, the tagline at heading size, the pitch, and a gold button.
 * The button sits under the words, not at the card's right edge, where the
 * floating chat button would cover it. One link, like PartnerCard, with the
 * same one-time shine.
 */
export function PartnerFeature({
  tagline = SPONSOR.tagline,
  pitch = "{name} is free, private and set up in under a minute.",
  cta = "Try {name}",
  className,
}: {
  tagline?: string;
  pitch?: string;
  cta?: string;
  className?: string;
}) {
  const ref = useRef<HTMLAnchorElement>(null);
  useRevealOnce(ref, true, 0.4);
  const vars = { name: SPONSOR.name };
  return (
    <PartnerLink
      ref={ref}
      className={cn(
        "keep-dark partner-card group flex flex-col gap-4 rounded-card bg-linear-to-br from-cashly-navy-from to-cashly-navy-to p-5 shadow-e2 ring-1 ring-cashly-gold/30 sm:flex-row sm:items-center sm:gap-6 sm:p-6",
        className,
      )}
    >
      <CashlyMark animate className="size-16 rounded-2xl ring-1 ring-cashly-gold/40 sm:size-20" />
      <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <span className="text-small font-semibold tracking-wide text-cashly-gold uppercase">
          <Tr en={SPONSOR.label} /> · <span className="normal-case">{SPONSOR.name}</span>
        </span>{" "}
        <span className="text-title font-display text-fg">
          <Tr en={tagline} vars={vars} />
        </span>{" "}
        <span className="text-body text-fg">
          <Tr en={pitch} vars={vars} />
        </span>{" "}
        <span className="mt-2 inline-flex min-h-11 items-center rounded-full bg-cashly-gold px-5 text-body font-semibold text-cashly-navy-from transition group-hover:brightness-110">
          <Tr en={cta} vars={vars} /> →
        </span>
      </span>
    </PartnerLink>
  );
}

/**
 * "Season 09 · Official partner: Cashly" under a season's header. The caller
 * decides when (lib/sponsor.ts `seasonPartnerShown`); this only says it.
 */
export function SeasonPartnerLine({ n, className }: { n: number; className?: string }) {
  const [lang] = useLang();
  const text = tr("{season} · Official partner: {name}", lang, {
    season: seasonName(n, lang),
    name: SPONSOR.name,
  });
  return (
    <PartnerLink
      className={cn(
        "inline-flex w-fit max-w-full items-center rounded-md text-small text-fg-muted transition-colors hover:text-fg",
        className,
      )}
    >
      <PartnerBadge text={lang === "bn" ? <span lang="bn">{text}</span> : text} />
    </PartnerLink>
  );
}
