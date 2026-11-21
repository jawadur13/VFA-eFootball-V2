"use client";

import Link from "next/link";
import { ArrowRight, CalendarClock, Gavel, PlayCircle } from "lucide-react";
import { useLang } from "@/lib/use-lang";
import { useWebAuction } from "@/components/web-shell/auction-state";
import { AUCTION_GUIDE_HREF, AUCTION_HREF, AUCTION_LIVE_HREF, AUCTION_PROMO } from "./promo";
import { hasStarted, startText, startsIn } from "./lib/start";
import { useNow } from "./hooks/use-now";

const COPY = {
  en: {
    eyebrow: "Season 09 auction",
    liveEyebrow: "Auction live",
    tz: "Bangladesh time",
    lead: "Every club bids live for its Season 09 squad. Managers bid from their dashboard; anyone can watch.",
    liveTitle: "The Season 09 auction is on",
    liveLead: "Managers: open your dashboard and bid. Everyone else: watch every bid live.",
    watch: "Watch live",
    guide: "How to join",
    rules: "Rules",
    bid: "Bid from my dashboard",
  },
  bn: {
    eyebrow: "সিজন ০৯ অকশন",
    liveEyebrow: "অকশন লাইভ",
    tz: "বাংলাদেশ সময়",
    lead: "সিজন ০৯-এর স্কোয়াডের জন্য প্রতিটি ক্লাব লাইভ বিড করবে। ম্যানেজাররা বিড করবেন ড্যাশবোর্ড থেকে; সবাই দেখতে পারবেন।",
    liveTitle: "সিজন ০৯ অকশন চলছে",
    liveLead: "ম্যানেজাররা: ড্যাশবোর্ড খুলে বিড করুন। বাকিরা: প্রতিটি বিড লাইভ দেখুন।",
    watch: "লাইভ দেখুন",
    guide: "কীভাবে যোগ দেবেন",
    rules: "নিয়ম",
    bid: "আমার ড্যাশবোর্ড থেকে বিড",
  },
} as const;

const BTN =
  "inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-body font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/**
 * The auction announcement at the top of the home page: the date and time,
 * a countdown, and the three ways in (watch, how to join, rules). From the
 * start time it turns into "the auction is on". Gone once the auction is
 * finished or AUCTION_PROMO is off.
 */
export function AuctionAnnouncement() {
  const [lang] = useLang();
  const now = useNow();
  const { known, status } = useWebAuction();
  if (!AUCTION_PROMO || (known && status === "finished")) return null;

  const t = COPY[lang];
  const live = (known && (status === "live" || status === "paused")) || (now !== null && hasStarted(now));
  const countdown = now === null ? null : startsIn(now, lang);
  const bnAttr = lang === "bn" ? "bn" : undefined;

  return (
    <section
      aria-labelledby="auction-announcement"
      lang={bnAttr}
      className="relative flex flex-col gap-4 overflow-hidden rounded-card bg-bg-elev p-5 shadow-e2 ring-1 ring-gold/30 before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-gold sm:p-6"
    >
      <div className="flex items-start gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-gold/15 text-gold">
          <Gavel className="size-6" aria-hidden="true" />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2 text-small font-semibold tracking-wide text-gold uppercase">
            {live ? <span className="size-2 rounded-full bg-danger" aria-hidden="true" /> : null}
            {live ? t.liveEyebrow : t.eyebrow}
          </span>
          <h2 id="auction-announcement" className="text-title font-display text-fg">
            {live ? t.liveTitle : startText(lang)}
          </h2>
          {!live ? (
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-small text-fg-muted">
              <span className="inline-flex items-center gap-1">
                <CalendarClock className="size-4" aria-hidden="true" /> {t.tz}
              </span>
              {countdown ? (
                <span className="rounded-full bg-gold/15 px-2 py-0.5 font-semibold text-gold tabular-nums">{countdown}</span>
              ) : null}
            </p>
          ) : null}
          <p className="text-body text-fg-muted">{live ? t.liveLead : t.lead}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 sm:pl-16">
        <Link href={AUCTION_LIVE_HREF} className={`${BTN} bg-gold text-bg hover:brightness-110`}>
          {t.watch} <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
        {live ? (
          <Link href="/dashboard/auction" className={`${BTN} bg-bg-raised text-fg hover:bg-bg-hover`}>
            {t.bid}
          </Link>
        ) : null}
        <Link href={AUCTION_GUIDE_HREF} className={`${BTN} bg-bg-raised text-fg hover:bg-bg-hover`}>
          <PlayCircle className="size-4" aria-hidden="true" /> {t.guide}
        </Link>
        <Link href={AUCTION_HREF} className={`${BTN} text-accent-blue hover:underline`}>
          {t.rules}
        </Link>
      </div>
    </section>
  );
}
