"use client";
import Link from "next/link";
import { PlayCircle } from "lucide-react";
import { formatCR } from "../lib/engine";
import { AUCTION_GUIDE_HREF } from "@/features/auction/promo";
import { hasStarted, startText, startsIn } from "@/features/auction/lib/start";
import { useNow } from "@/features/auction/hooks/use-now";
import type { Snapshot } from "../lib/snapshot";
import { digits, fill, L, type Lang } from "../lib/i18n";
import { ClubSquads } from "./ClubSquads";
import { AuctionPartnerBar } from "./PartnerBar";
import { sponsorShown } from "@/lib/sponsor";
import { PoolBrowser } from "./PoolBrowser";

/**
 * The loading state for the auction page, at the height of what replaces it (the intro card,
 * then the clubs table area), so nothing below it jumps when the auction arrives. At least a screen
 * tall, so the footer never starts on screen and then moves away.
 */
export function UpcomingSkeleton({ lang }: { lang: Lang }) {
  return (
    <div className="flex min-h-svh flex-col gap-6">
      <p role="status" className="sr-only">{L[lang].loading}</p>
      <div aria-hidden className="h-[240px] animate-pulse rounded-2xl bg-bg-elev motion-reduce:animate-none" />
      {/* The partner bar's place (PartnerBar.tsx), so it does not push the table down when it arrives. */}
      {sponsorShown("auctionBar") ? <div aria-hidden className="h-14 rounded-xl bg-bg-elev" /> : null}
      <div aria-hidden className="h-[640px] animate-pulse rounded-xl bg-bg-elev motion-reduce:animate-none" />
    </div>
  );
}

/**
 * Before the admin presses Start: the settings, every club's starting money,
 * who is kept, and the pool (PoolBrowser). The pool is listed by name, never in
 * selling order — the order is the admin's to reveal one player at a time.
 */
export function UpcomingView({ snap, lang, highlight }: { snap: Snapshot; lang: Lang; highlight?: string }) {
  const t = L[lang];
  const n = (v: string) => digits(v, lang);
  const club = (id: string | null) => snap.clubs.find((c) => c.team_id === id)?.name ?? "";
  const kept = snap.lots
    .filter((l) => l.status === "kept")
    .sort((a, b) => club(a.kept_team_id).localeCompare(club(b.kept_team_id)) || (a.keep_rank ?? 0) - (b.keep_rank ?? 0));
  const poolSize = snap.lots.filter((l) => l.status === "queued").length;
  const now = useNow();
  const ahead = now === null || !hasStarted(now);
  const countdown = now === null ? null : startsIn(now, lang);

  return (
    <div className="flex flex-col gap-6">
      <section className="flex min-h-[240px] flex-col gap-2 rounded-2xl bg-bg-elev p-5 shadow-e1">
        <h2 className="text-title font-display text-gold">{t.soon}</h2>
        {ahead ? (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-body font-medium text-fg">
            {fill(t.startsOn, { when: startText(lang) })}
            {countdown ? (
              <span className="rounded-full bg-gold/15 px-2 py-0.5 text-small font-semibold text-gold tabular-nums">{countdown}</span>
            ) : null}
          </p>
        ) : null}
        <p className="text-body text-fg-muted">{t.soonLead}</p>
        <Link
          href={AUCTION_GUIDE_HREF}
          className="inline-flex min-h-11 w-fit items-center gap-1.5 rounded-md text-body font-medium text-accent-blue hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <PlayCircle className="size-4" aria-hidden="true" /> {t.howToJoin}
        </Link>
        <p className="text-small text-fg-subtle tabular-nums">
          {n(String(snap.auction.timer_seconds))} {t.perPlayer} · {t.stepLabel} +{n(formatCR(snap.auction.step_tenths))} CR
          · {n(String(poolSize))} {t.players}
        </p>
      </section>

      <AuctionPartnerBar lang={lang} />

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <ClubSquads snap={snap} highlight={highlight} mine={highlight} lang={lang} />
        <section className="flex flex-col gap-2 rounded-xl bg-bg-elev p-4 shadow-e1">
          <h3 className="text-subtitle font-display text-fg">{t.kept}</h3>
          {kept.length === 0 ? <p className="text-small text-fg-muted">{t.noKept}</p> : (
            <ul className="flex flex-col gap-1.5 text-small">
              {kept.map((l) => (
                <li key={l.id} className={`flex justify-between gap-3 ${l.kept_team_id === highlight ? "text-gold" : "text-fg"}`}>
                  <span className="min-w-0 truncate">{l.player_name} <span className="text-fg-subtle">· {l.position}</span></span>
                  <span className="shrink-0 text-fg-muted">{club(l.kept_team_id)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <PoolBrowser snap={snap} lang={lang} />
    </div>
  );
}
