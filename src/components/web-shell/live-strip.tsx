"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { PAGE_FRAME } from "@/components/ui/page-container";
import { AUCTION_LIVE_HREF, AUCTION_PROMO } from "@/features/auction/promo";
import { STRIP_ROTATION_MS, SPONSOR, sponsorShown, stripPhaseAt, stripPhases } from "@/lib/sponsor";
import { PartnerBadge, PartnerLink } from "@/components/sponsor/partner";
import { Tr } from "@/components/public/tr";
import { auctionStrip, type AuctionState, type StripTone } from "./nav-model";
import { hasStarted, startText } from "@/features/auction/lib/start";
import { useNow } from "@/features/auction/hooks/use-now";

/*
  One height for the strip and its placeholder, so neither the status arriving
  nor the header's Suspense fallback resolving moves the page: 36px (44px on
  touch) plus the 1px rule.
*/
const STRIP_BOX = "box-content h-9 border-b pointer-coarse:h-11";

// gold: auction = money
const TONE: Record<StripTone, { box: string; dot: string }> = {
  neutral: { box: "border-border bg-bg-elev", dot: "bg-fg-subtle" },
  soon: { box: "border-gold/25 bg-gold/10", dot: "bg-gold" },
  live: { box: "border-danger/30 bg-danger/10", dot: "bg-danger motion-safe:animate-pulse" },
};

/*
  Reduced motion, read without an effect: the server and the first client
  render say "no" (the rotating layout, showing the status), and the real
  preference takes over right after hydration.
*/
const REDUCE = "(prefers-reduced-motion: reduce)";
const subscribeReduce = (onChange: () => void) => {
  const mq = window.matchMedia(REDUCE);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
};
const reduceNow = () => window.matchMedia(REDUCE).matches;
const reduceOnServer = () => false;

/** Both phases share one cell, so the crossfade never changes the strip's size. */
const PHASE =
  "col-start-1 row-start-1 flex h-full min-w-0 items-center gap-2 text-small font-medium text-fg transition-opacity duration-500 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring";
const SHOWN = "opacity-100";
const HIDDEN = "pointer-events-none opacity-0";

/**
 * The slim bar under the website header while the auction is on (spec §4.2).
 * Only the auction for now: there is no cheap "live match now" read in the
 * public data layer, and this bar sits on every page.
 *
 * While the promotion is on it is rendered at full height from the server
 * render, with a neutral "S09 Auction" label; the label and colour change in
 * place once the status is known, and it collapses only if that status is
 * finished or none. Not sticky — the header is. The dot pulses only without
 * reduced motion.
 *
 * The partner (src/lib/sponsor.ts): every 6 s the strip crossfades between the
 * auction status (its link unchanged) and "Official partner: Cashly" (a link
 * to Cashly), pausing while it is pointed at or focused. Under reduced motion
 * it never rotates: the status stays, with " · Official partner: Cashly"
 * beside it from `sm`, where it fits. The height never changes either way.
 */
export function LiveStrip({ state }: { state: AuctionState }) {
  // The start time while it is ahead (assumed ahead until the clock is read, so the label does not flip).
  const now = useNow(60_000);
  const strip = auctionStrip(
    state,
    AUCTION_PROMO,
    now === null || !hasStarted(now) ? startText("en", { short: true }) : undefined,
  );
  const reduceMotion = useSyncExternalStore(subscribeReduce, reduceNow, reduceOnServer);
  const partner = sponsorShown("liveStrip");
  const phases = stripPhases({ reduceMotion, partner });
  const [tick, setTick] = useState(0);
  const [paused, setPaused] = useState(false);
  const rotating = strip !== null && phases.length > 1 && !paused;

  useEffect(() => {
    if (!rotating) return;
    const id = window.setInterval(() => setTick((t) => t + 1), STRIP_ROTATION_MS);
    return () => window.clearInterval(id);
  }, [rotating]);

  if (!strip) return null;
  const tone = TONE[strip.tone];
  const phase = stripPhaseAt(tick, phases);
  const dot = <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", tone.dot)} />;
  const arrow = (
    <ArrowRight
      aria-hidden="true"
      className="ml-auto size-4 shrink-0 text-fg-muted transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
    />
  );
  const partnerText = <Tr en="Official partner: {name}" vars={{ name: SPONSOR.name }} />;

  if (partner && reduceMotion) {
    // Static: the status link stretches over the strip; the partner link sits above it.
    return (
      <div data-live-strip className={cn(STRIP_BOX, "app:hidden", tone.box)}>
        <div
          className={cn(
            PAGE_FRAME,
            "group relative flex h-full items-center gap-2 text-small font-medium text-fg",
          )}
        >
          {dot}
          <Link
            href={AUCTION_LIVE_HREF}
            className="min-w-0 truncate after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
          >
            {strip.label}
          </Link>
          <PartnerLink className="relative z-10 hidden h-full shrink-0 items-center gap-1.5 text-fg-muted transition-colors hover:text-fg sm:inline-flex">
            <span aria-hidden="true">·</span>
            <PartnerBadge text={partnerText} />
          </PartnerLink>
          {arrow}
        </div>
      </div>
    );
  }

  const onStatus = phase === "status";
  return (
    <div
      data-live-strip
      className={cn(STRIP_BOX, "app:hidden", tone.box)}
      // Hover pauses for a real mouse only: a tap fires synthetic mouse events
      // that would otherwise freeze the rotation until the next tap elsewhere.
      onPointerEnter={(e) => { if (e.pointerType === "mouse") setPaused(true); }}
      onPointerLeave={(e) => { if (e.pointerType === "mouse") setPaused(false); }}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className={cn(PAGE_FRAME, "grid h-full")}>
        <Link
          href={AUCTION_LIVE_HREF}
          aria-hidden={onStatus ? undefined : true}
          tabIndex={onStatus ? undefined : -1}
          // Dot and label from the left, arrow at the right: when the label
          // changes, only its text does — nothing beside it moves.
          className={cn(PHASE, "group", onStatus ? SHOWN : HIDDEN)}
        >
          {dot}
          <span className="truncate">{strip.label}</span>
          {arrow}
        </Link>
        {phases.includes("partner") ? (
          <PartnerLink
            ownFocus
            aria-hidden={onStatus ? true : undefined}
            tabIndex={onStatus ? -1 : undefined}
            className={cn(PHASE, "group", onStatus ? HIDDEN : SHOWN)}
          >
            <PartnerBadge text={partnerText} />
            <ExternalLink aria-hidden="true" className="ml-auto size-4 shrink-0 text-fg-muted" />
          </PartnerLink>
        ) : null}
      </div>
    </div>
  );
}

/**
 * What the layout shows while the header streams in: the header's own height
 * (64px plus its rule) and, while the promotion is on, the strip's.
 */
export function WebHeaderFallback() {
  return (
    <div className="app:hidden" aria-hidden="true">
      <div className="box-content h-16 border-b border-border bg-bg" />
      {AUCTION_PROMO ? <div data-live-strip className={cn(STRIP_BOX, TONE.neutral.box)} /> : null}
    </div>
  );
}
