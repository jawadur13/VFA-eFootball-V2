"use client";

import Link from "next/link";
import { ArrowRight, Gavel } from "lucide-react";
import { AUCTION_HREF, AUCTION_PROMO, AUCTION_SEASON } from "./promo";

/*
  The home page's way into /auction-rule. It renders nothing once AUCTION_PROMO
  is false, so the page that uses it needs no condition of its own — and
  removing the feature is deleting one line there. Styled with the site's own
  tokens: it lives in the site's chrome, not in the explainer.

  The header and phone-menu entries live in src/components/web-shell
  (auction-link.tsx, live-strip.tsx); see README.md beside this file.
*/

function SeasonPill() {
  return (
    <span className="rounded-full bg-gold/15 px-1.5 py-px text-small leading-4 font-semibold text-gold">
      {AUCTION_SEASON}
    </span>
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
