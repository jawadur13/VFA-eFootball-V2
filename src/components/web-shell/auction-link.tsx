import Link from "next/link";
import { Gavel } from "lucide-react";
import { cn } from "@/lib/utils";
import { AUCTION_SEASON, type auctionEntry } from "./nav-model";
import { panelLink } from "./styles";

type Entry = ReturnType<typeof auctionEntry>;

/** The one auction entry in the website menus: "S09 Auction" and its status. */
export function AuctionLink({
  entry,
  active,
  className,
}: {
  entry: Entry;
  active: boolean;
  className?: string;
}) {
  return (
    <Link
      href={entry.href}
      aria-current={active ? "page" : undefined}
      className={cn(panelLink(active), "flex min-h-11 items-center gap-2.5 px-3 py-2", className)}
    >
      <Gavel className="size-4 shrink-0 text-gold" aria-hidden="true" />
      <span className="text-body font-medium">{AUCTION_SEASON} Auction</span>
      <AuctionStatus entry={entry} />
    </Link>
  );
}

function AuctionStatus({ entry }: { entry: Entry }) {
  return (
    <span
      className={cn(
        "ml-auto flex items-center gap-1.5 rounded-full px-2 py-px text-[13px] leading-5 font-semibold",
        entry.live ? "bg-danger/15 text-danger" : "bg-gold/15 text-gold",
      )}
    >
      {entry.live ? (
        <span
          aria-hidden="true"
          className="size-1.5 rounded-full bg-danger motion-safe:animate-pulse"
        />
      ) : null}
      {entry.status}
    </span>
  );
}
