"use client";
import { useEffect, useId, useRef, useState } from "react";
import { Check } from "lucide-react";
import { browserClient } from "@/lib/supabase-browser";
import { bidOptions, bidRefusal, formatCR, type ClubState, type Refusal } from "../lib/engine";
import { currentLot, remainingMs, type ClubRow, type Snapshot } from "../lib/snapshot";
import { digits, fill, L, type Lang } from "../lib/i18n";
import { leadStatus } from "../lib/status";
import { friendlyBidError } from "../lib/errors";
import { Countdown } from "./Countdown";

const toState = (c: ClubRow): ClubState => ({
  start: c.start_tenths, spent: c.spent_tenths, signed: c.signed, gk: c.gk, openSlots: c.open_slots,
  gkNeeded: c.gk_needed, additional: c.additional_tenths, maxBid: c.max_bid_tenths,
});

/** One club's bid buttons. `onBid` lets the admin desk bid on a club's behalf. */
export function BidPanel({ snap, teamId, lang, serverNow, onBid }: {
  snap: Snapshot; teamId: string; lang: Lang; serverNow: () => number;
  onBid?: (lotId: string, amount: number) => Promise<string | null>;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [held, setHeld] = useState(false);
  const [seenLot, setSeenLot] = useState<string | null>(null);
  const uid = useId();
  const t = L[lang];
  const ls = leadStatus(snap, teamId);

  // The server refuses bids once the clock hits 0; mirror that without a render per frame.
  useEffect(() => {
    const check = () => setExpired(remainingMs(snap, serverNow()) === 0);
    check();
    const timer = setInterval(check, 250);
    return () => clearInterval(timer);
  }, [snap, serverNow]);

  // A short buzz (Android) the moment this club goes from not-outbid to outbid.
  const prevKind = useRef(ls.kind);
  useEffect(() => {
    if (ls.kind === "outbid" && prevKind.current !== "outbid" && !onBid) {
      try { navigator.vibrate?.(40); } catch { /* not supported */ }
    }
    prevKind.current = ls.kind;
  }, [ls.kind, onBid]);

  const club = snap.clubs.find((c) => c.team_id === teamId);
  const lot = currentLot(snap);
  // A new player starts with a clean slate (adjusting state during render, per React docs).
  if ((lot?.id ?? null) !== seenLot) { setSeenLot(lot?.id ?? null); setMessage(null); }
  if (!club) return <p className="text-body text-fg-muted">{t.notInAuction}</p>;
  const s = toState(club);
  const n = (v: number) => digits(formatCR(v), lang);
  const live = snap.auction.status === "live" && lot?.status === "live" && !expired;
  const as = snap.auction.status;
  const status = as === "setup" ? t.notStarted
    : as === "finished" || as === "confirmed" ? t.finishedShort
    : as === "paused" ? t.paused
    : !lot || lot.status !== "live" ? t.waiting
    : expired ? t.timeUp : null;
  const holding = held && lot?.top_team_id !== teamId;
  const opts = bidOptions(lot?.top_bid_tenths ?? null, snap.auction.step_tenths);
  const leaderName = ls.kind === "outbid" ? snap.clubs.find((c) => c.team_id === ls.byTeamId)?.name ?? "" : "";

  const place = async (amount: number) => {
    if (!lot) return;
    setBusy(true); setMessage(null);
    try {
      const error = onBid
        ? await onBid(lot.id, amount)
        : (await browserClient().rpc("auction_place_bid", { p_lot: lot.id, p_amount: amount })).error?.message ?? null;
      // Admins (onBid) see the raw server reason; managers get the friendly, translated line.
      if (error) setMessage(onBid ? error : friendlyBidError(error, lang));
      else { setHeld(true); setTimeout(() => setHeld(false), 600); }
    } catch {
      setMessage(t.connection);
    } finally {
      setBusy(false);
    }
  };
  const refusalFor = (amount: number) => lot
    ? bidRefusal(s, { position: lot.position, amount, top: lot.top_bid_tenths, step: snap.auction.step_tenths,
      leading: lot.top_team_id === teamId, live })
    : { code: "paused" as const };
  /** `label` is null for the main button, else the quick label ("+1"). */
  const reason = (r: Refusal, label: string | null): string => {
    switch (r.code) {
      case "paused": return status ?? t.paused;
      case "leading": return lot?.top_bid_tenths != null ? `${t.youLead} ${n(lot.top_bid_tenths)} CR` : t.youLead;
      case "gkOnly": return t.gkOnlySlots;
      case "tooLow": return label === null ? fill(t.nextValid, { amount: n(r.min) }) : fill(t.belowNext, { label, amount: n(r.min) });
      case "aboveMax": return label === null ? fill(t.aboveMax, { amount: n(r.max) }) : fill(t.aboveMaxFor, { label, amount: n(r.max) });
    }
  };
  const mainId = `${uid}-main`;
  const quickId = `${uid}-quick`;
  const mainRefusal = refusalFor(opts.main);
  const mainText = mainRefusal && mainRefusal.code !== "paused" ? reason(mainRefusal, null) : null;
  const quick = ([["+1", opts.plus1], ["+2", opts.plus2], ["+5", opts.plus5]] as const).map(([raw, amount]) => {
    const label = `${digits(raw, lang)} CR`;
    const r = refusalFor(amount);
    return { key: raw, label, amount, r, text: !mainRefusal && r ? reason(r, label) : null };
  });
  const quickTexts = quick.flatMap((q) => (q.text ? [q.text] : []));
  const statusId = `${uid}-status`;
  // Point aria-describedby only at a reason that is actually on the page.
  const mainDescribedBy = mainText ? mainId : mainRefusal?.code === "paused" && status ? statusId : undefined;
  const quickDescribedBy = (q: (typeof quick)[number]) => (q.text ? quickId : q.r ? mainDescribedBy : undefined);
  const button = (amount: number, text: string, refusal: Refusal | null, describedBy?: string, primary = false) => (
    <button type="button" disabled={busy || holding || refusal !== null} onClick={() => place(amount)}
      aria-describedby={refusal ? describedBy : undefined}
      className={`min-h-11 rounded-xl px-2 font-display tabular-nums disabled:opacity-40 ${primary ? "min-h-12 bg-accent-blue px-4 text-2xl text-bg phone:short:min-h-11 phone:short:text-xl" : "whitespace-nowrap bg-bg-hover text-small text-fg @sm:text-lg phone:short:px-1"}`}>
      {text}
    </button>
  );

  // Manager view on a phone: the outer card dissolves (display: contents) so the bid bar is a
  // direct child of the page column. A sticky element cannot leave its containing block, so this
  // is what lets it pin to the bottom of the screen while the player card is still above it.
  // The admin desk (onBid) keeps one plain card with no sticky bar.
  const phoneBar = !onBid;
  return (
    <section className={phoneBar
      ? "flex flex-col gap-4 phone:contents wide:rounded-2xl wide:bg-bg-elev wide:p-4 wide:shadow-e2"
      : "flex flex-col gap-4 rounded-2xl bg-bg-elev p-4 shadow-e2"}>
      <div className={phoneBar
        ? "flex flex-col gap-4 phone:rounded-2xl phone:bg-bg-elev phone:p-4 phone:shadow-e2"
        : "flex flex-col gap-4"}>
      <div className="flex flex-col gap-1">
        <dl className="grid grid-cols-4 gap-2 text-center tabular-nums">
          <div><dt className="text-small text-fg-subtle">{t.money}</dt><dd className="text-subtitle">{n(club.start_tenths - club.spent_tenths)}</dd></div>
          <div><dt className="text-small text-fg-subtle">{t.maxBid}</dt><dd className="text-subtitle text-gold">{n(club.max_bid_tenths)}</dd></div>
          <div><dt className="text-small text-fg-subtle">{t.squad}</dt><dd className="text-subtitle">{digits(`${club.signed}/24`, lang)}</dd></div>
          <div><dt className="text-small text-fg-subtle">{t.gk}</dt><dd className="text-subtitle">
            {club.gk_needed > 0 ? (
              <span className="inline-flex items-center rounded-full bg-warning/15 px-2 py-0.5 text-warning" title={t.gkNeeded}>
                {digits(`${club.gk}/2`, lang)}<span className="sr-only"> — {t.gkNeeded}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-success">
                {digits(String(club.gk), lang)}<Check aria-hidden className="size-3.5" /><span className="sr-only"> — {t.gkDone}</span>
              </span>
            )}
          </dd></div>
        </dl>
        <p className="text-center text-small text-fg-subtle">{t.legend}</p>
      </div>
      {s.gkNeeded > 0 && s.openSlots <= s.gkNeeded ? (
        <p className="rounded-lg bg-warning/10 p-2 text-small text-warning">{t.gkOnlySlots}</p>) : null}
      </div>
      {/* In the app shell the bar sits on top of the tab bar (--app-tabbar-offset, set in globals.css while a tab bar is on the page; 0 otherwise), which already clears the home indicator. */}
      {/* data-no-ptr: a drag on the bid bar (the slider, the buttons) is never a pull to refresh. */}
      <div data-no-ptr="" className={phoneBar
        ? "flex flex-col gap-2 phone:sticky phone:bottom-[var(--app-tabbar-offset,0px)] phone:z-30 phone:-mx-4 sm:phone:-mx-6 phone:border-t phone:border-border phone:bg-bg/95 phone:px-4 sm:phone:px-6 phone:pt-3 phone:pb-[max(12px,calc(env(safe-area-inset-bottom)_-_var(--app-tabbar-offset,0px)))] phone:backdrop-blur phone:short:col-span-2 phone:short:gap-1.5 phone:short:pt-2 phone:short:pb-[max(8px,calc(env(safe-area-inset-bottom)_-_var(--app-tabbar-offset,0px)))]"
        : "flex flex-col gap-2"}>
        {phoneBar ? <div className="flex items-center justify-between gap-2 wide:hidden">
          <span className="min-w-0 truncate text-small text-fg-muted">
            {lot ? `${lot.player_name} · ${lot.position}` : ""}
            {lot && lot.top_bid_tenths !== null ? <> · <span className="font-medium text-gold">{n(lot.top_bid_tenths)} CR</span></> : null}
          </span>
          <Countdown snap={snap} serverNow={serverNow} lang={lang} compact className="phone:short:text-subtitle" />
        </div> : null}
        {status ? <p id={statusId} className="text-center text-small font-medium text-warning">{status}</p> : null}
        <div role="status" aria-live="polite">
        {ls.kind === "leading" ? (
          <p className="flex items-center justify-center gap-2 rounded-xl bg-success/15 px-3 py-2 text-body font-medium text-success phone:short:py-1 phone:short:text-small">
            <Check className="size-4" aria-hidden /> {t.youLead} {n(ls.amount)} CR
          </p>
        ) : ls.kind === "outbid" ? (
          <p key={ls.amount} className="animate-[pulse_1s_ease-out_1] rounded-xl bg-danger/15 px-3 py-2 text-center text-body font-medium text-danger motion-reduce:animate-none phone:short:py-1 phone:short:text-small">
            {fill(t.outbidBy, { amount: n(ls.amount), club: leaderName })}
          </p>
        ) : null}
        </div>
        {/* Landscape phone: the main bid and the quick bids share one row to keep the bar short. */}
        <div className={phoneBar
          ? "flex flex-col gap-2 phone:short:grid phone:short:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
          : "flex flex-col gap-2"}>
          {button(opts.main, `${t.bid} ${n(opts.main)} CR`, mainRefusal, mainDescribedBy, true)}
          {/* When leading, the pill already says it; keep the reason for screen readers only. */}
          {mainText ? <p id={mainId} className={mainRefusal?.code === "leading" ? "sr-only" : "text-small text-fg-muted phone:short:order-last phone:short:col-span-2"}>{mainText}</p> : null}
          {/* Sized by its own width: a tablet half-column is as narrow as a phone. */}
          <div className="@container grid grid-cols-3 gap-2">
            {quick.map((q) => <span key={q.key} className="contents">{button(q.amount, `${q.label} → ${n(q.amount)}`, q.r, quickDescribedBy(q))}</span>)}
          </div>
        </div>
        {quickTexts.length ? <p id={quickId} className="text-small text-fg-muted">{quickTexts.join("; ")}</p> : null}
        <div role="alert">{message ? <p className="text-small text-danger">{message}</p> : null}</div>
      </div>
    </section>
  );
}
