"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Gavel } from "lucide-react";
import { cn } from "@/lib/utils";
import { AUCTION_HREF, AUCTION_LIVE_HREF, AUCTION_PROMO } from "./promo";

/*
  The ways into /auction-rule from the rest of the site. Each renders nothing
  once AUCTION_PROMO is false, so the places that use them need no condition
  of their own — and removing the feature is deleting one line at each.
  Styled with the site's own tokens: these live in the site's chrome, not in
  the explainer.
*/

function SeasonPill() {
  return (
    <span className="rounded-full bg-gold/15 px-1.5 py-px text-[11px] leading-4 font-semibold text-gold">
      S09
    </span>
  );
}

/**
 * "Auction S09" in the public nav.
 *
 * `menu`: inside the desktop "More" dropdown, at every desktop width. There is
 * no top-row entry — the row is already full at lg (the owner's call).
 * `drawer`: the phone menu.
 */
export function AuctionNavLink({ variant }: { variant: "menu" | "drawer" }) {
  const pathname = usePathname();
  if (!AUCTION_PROMO) return null;
  const active = pathname === AUCTION_HREF;
  const liveActive = pathname === AUCTION_LIVE_HREF;
  if (variant === "menu") {
    return (
      <>
        <Link
          href={AUCTION_HREF}
          aria-current={active ? "page" : undefined}
          className={cn(
            "flex flex-col gap-0.5 rounded-lg px-3 py-2 transition-colors",
            active ? "bg-bg-hover text-fg" : "text-fg-body hover:bg-bg-hover",
          )}
        >
          <span className="flex items-center gap-1.5 text-body font-medium">
            Auction
            <SeasonPill />
          </span>
          <span className="text-small text-fg-subtle">
            Season 09 auction rules
          </span>
        </Link>
        <Link
          href={AUCTION_LIVE_HREF}
          aria-current={liveActive ? "page" : undefined}
          className={cn(
            "flex flex-col gap-0.5 rounded-lg px-3 py-2 transition-colors",
            liveActive
              ? "bg-bg-hover text-fg"
              : "text-fg-body hover:bg-bg-hover",
          )}
        >
          <span className="text-body font-medium">Live auction</span>
          <span className="text-small text-fg-subtle">Watch the bidding</span>
        </Link>
      </>
    );
  }
  return (
    <>
      <Link
        href={AUCTION_HREF}
        aria-current={active ? "page" : undefined}
        className={cn(
          "mb-1 flex items-center gap-1.5 rounded-md px-3 py-2.5 text-body transition-colors",
          active
            ? "bg-bg-hover font-medium text-fg"
            : "text-fg-muted hover:bg-bg-elev hover:text-fg",
        )}
      >
        Auction
        <SeasonPill />
      </Link>
      <Link
        href={AUCTION_LIVE_HREF}
        aria-current={liveActive ? "page" : undefined}
        className={cn(
          "mb-1 flex items-center gap-1.5 rounded-md px-3 py-2.5 text-body transition-colors",
          liveActive
            ? "bg-bg-hover font-medium text-fg"
            : "text-fg-muted hover:bg-bg-elev hover:text-fg",
        )}
      >
        Live auction
      </Link>
    </>
  );
}

/** The card near the top of the home page. */
export function AuctionHomeBanner() {
  if (!AUCTION_PROMO) return null;
  return (
    <Link
      href={AUCTION_HREF}
      className="group flex flex-col gap-3 rounded-xl bg-bg-elev p-5 shadow-e1 transition-colors hover:bg-bg-hover sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-gold/15 text-gold">
          <Gavel className="size-5" aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-subtitle font-display text-fg">
              Season 09 auction: how the 100 CR budget works
            </span>
            <SeasonPill />
          </span>
          <span className="text-small text-fg-muted">
            The rules, retention and direct signing, and a simulator to try bids
            — in English and বাংলা.
          </span>
        </div>
      </div>
      <span className="flex shrink-0 items-center gap-1 text-body font-medium text-accent-blue">
        Read the rules
        <ArrowRight
          className="size-4 transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </span>
    </Link>
  );
}
