"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { PAGE_FRAME } from "@/components/ui/page-container";
import type { OpenAuctionStatus } from "@/features/auction-live/client/use-open-auction";
import { auctionStrip } from "./nav-model";

/**
 * The slim bar under the website header while something is happening (spec
 * §4.2). Only the auction for now: there is no cheap "live match now" read in
 * the public data layer, and this bar sits on every page.
 *
 * Not sticky — the header is. It says "something is on" once, at the top, and
 * scrolls away with the page. The dot pulses only without reduced motion.
 */
export function LiveStrip({ status }: { status: OpenAuctionStatus | null }) {
  const strip = auctionStrip(status);
  if (!strip) return null;

  return (
    <div
      className={cn(
        "border-b app:hidden",
        strip.live ? "border-danger/30 bg-danger/10" : "border-gold/25 bg-gold/10",
      )}
    >
      <Link
        href="/auction"
        className={cn(
          PAGE_FRAME,
          "group flex min-h-9 items-center justify-center gap-2 text-small font-medium text-fg pointer-coarse:min-h-11",
          "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "size-2 shrink-0 rounded-full",
            strip.live ? "bg-danger motion-safe:animate-pulse" : "bg-gold",
          )}
        />
        <span>{strip.label}</span>
        <ArrowRight
          aria-hidden="true"
          className="size-4 text-fg-muted transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
        />
      </Link>
    </div>
  );
}
