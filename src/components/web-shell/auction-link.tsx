import Link from "next/link";
import { Gavel } from "lucide-react";
import { cn } from "@/lib/utils";
import { AUCTION_HREF, AUCTION_SEASON } from "@/features/auction/promo";
import type { auctionEntry } from "./nav-model";
import { panelLink } from "./styles";

type Entry = ReturnType<typeof auctionEntry>;

/**
 * The one auction entry in the website menus: "S09 Auction" and its status.
 * While it points at the live auction (which does not link to the rules) and
 * the promotion is on, a short "Rules" link sits beside it.
 */
export function AuctionLink({
  entry,
  isActive,
  className,
}: {
  entry: Entry;
  isActive: (href: string) => boolean;
  className?: string;
}) {
  const active = isActive(entry.href);
  return (
    <div className="flex gap-1">
      <Link
        href={entry.href}
        aria-current={active ? "page" : undefined}
        className={cn(
          panelLink(active),
          "flex min-h-11 min-w-0 flex-1 items-center gap-2.5 px-3 py-2",
          className,
        )}
      >
        {/* gold: auction = money */}
        <Gavel className="size-4 shrink-0 text-gold" aria-hidden="true" />
        <span className="text-body font-medium whitespace-nowrap">{AUCTION_SEASON} Auction</span>
        {entry.status ? <AuctionStatus entry={entry} /> : null}
      </Link>
      {entry.rules ? (
        <Link
          href={AUCTION_HREF}
          aria-current={isActive(AUCTION_HREF) ? "page" : undefined}
          className={cn(
            panelLink(isActive(AUCTION_HREF)),
            "flex min-h-11 shrink-0 items-center px-3 text-small",
            className,
          )}
        >
          Rules
        </Link>
      ) : null}
    </div>
  );
}

/*
  Gold on gold/15 for the calm states. Live is solid (page colour on danger):
  danger text on a danger tint falls under 4.5:1 on the raised panel and a
  hovered row (scripts/contrast-check.mjs, "Auction pill").
*/
function AuctionStatus({ entry }: { entry: Entry }) {
  // gold: auction = money
  return (
    <span
      className={cn(
        "ml-auto flex shrink-0 items-center gap-1.5 rounded-full px-2 py-px text-small leading-5 font-semibold whitespace-nowrap",
        entry.live ? "bg-danger text-bg" : "bg-gold/15 text-gold",
      )}
    >
      {entry.live ? (
        <span aria-hidden="true" className="size-1.5 rounded-full bg-bg motion-safe:animate-pulse" />
      ) : null}
      {entry.status}
    </span>
  );
}
