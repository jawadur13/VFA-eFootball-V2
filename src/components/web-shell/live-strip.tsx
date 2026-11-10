import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { PAGE_FRAME } from "@/components/ui/page-container";
import { AUCTION_LIVE_HREF, AUCTION_PROMO } from "@/features/auction/promo";
import { auctionStrip, type AuctionState, type StripTone } from "./nav-model";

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
 */
export function LiveStrip({ state }: { state: AuctionState }) {
  const strip = auctionStrip(state, AUCTION_PROMO);
  if (!strip) return null;
  const tone = TONE[strip.tone];

  return (
    <div data-live-strip className={cn(STRIP_BOX, "app:hidden", tone.box)}>
      <Link
        href={AUCTION_LIVE_HREF}
        className={cn(
          PAGE_FRAME,
          // Dot and label from the left, arrow at the right: when the label
          // changes, only its text does — nothing beside it moves.
          "group flex h-full items-center gap-2 text-small font-medium text-fg",
          "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
        )}
      >
        <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", tone.dot)} />
        <span className="truncate">{strip.label}</span>
        <ArrowRight
          aria-hidden="true"
          className="ml-auto size-4 shrink-0 text-fg-muted transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
        />
      </Link>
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
