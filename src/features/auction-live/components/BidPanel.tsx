"use client";
import { useEffect, useState } from "react";
import { browserClient } from "@/lib/supabase-browser";
import { bidOptions, bidRefusal, formatCR, type ClubState } from "../lib/engine";
import { currentLot, remainingMs, type ClubRow, type Snapshot } from "../lib/snapshot";
import { digits, type Lang } from "../lib/i18n";

const toState = (c: ClubRow): ClubState => ({
  start: c.start_tenths, spent: c.spent_tenths, signed: c.signed, gk: c.gk, openSlots: c.open_slots,
  gkNeeded: c.gk_needed, additional: c.additional_tenths, maxBid: c.max_bid_tenths,
});
const WHY = {
  paused: "Paused", leading: "You are the highest bidder", gkOnly: "Your last slots are for goalkeepers",
  tooLow: "Below the next valid bid", aboveMax: "Above your max",
} as const;

/** One club's bid buttons. `onBid` lets the admin desk bid on a club's behalf. */
export function BidPanel({ snap, teamId, lang, serverNow, onBid }: {
  snap: Snapshot; teamId: string; lang: Lang; serverNow: () => number;
  onBid?: (lotId: string, amount: number) => Promise<string | null>;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);

  // The server refuses bids once the clock hits 0; mirror that without a render per frame.
  useEffect(() => {
    const check = () => setExpired(remainingMs(snap, serverNow()) === 0);
    check();
    const t = setInterval(check, 250);
    return () => clearInterval(t);
  }, [snap, serverNow]);

  const club = snap.clubs.find((c) => c.team_id === teamId);
  const lot = currentLot(snap);
  if (!club) return <p className="text-body text-fg-muted">Your club is not in this auction.</p>;
  const s = toState(club);
  const n = (v: number) => digits(formatCR(v), lang);
  const live = snap.auction.status === "live" && lot?.status === "live" && !expired;
  const opts = bidOptions(lot?.top_bid_tenths ?? null, snap.auction.step_tenths);

  const place = async (amount: number) => {
    if (!lot) return;
    setBusy(true); setMessage(null);
    try {
      const error = onBid
        ? await onBid(lot.id, amount)
        : (await browserClient().rpc("auction_place_bid", { p_lot: lot.id, p_amount: amount })).error?.message ?? null;
      if (error) setMessage(error);
    } catch {
      setMessage("Could not place the bid. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };
  const refusalFor = (amount: number) => lot
    ? bidRefusal(s, { position: lot.position, amount, top: lot.top_bid_tenths, step: snap.auction.step_tenths,
      leading: lot.top_team_id === teamId, live })
    : { code: "paused" as const };
  const button = (amount: number, label: string, primary = false) => {
    const refusal = refusalFor(amount);
    return (
      <button type="button" disabled={busy || refusal !== null} onClick={() => place(amount)}
        title={refusal ? WHY[refusal.code] : undefined}
        className={`min-h-11 rounded-xl px-4 font-display tabular-nums disabled:opacity-40 ${primary ? "bg-accent-blue text-2xl text-bg" : "bg-bg-hover text-lg text-fg"}`}>
        {label} · {n(amount)}
      </button>
    );
  };
  const blocked = refusalFor(opts.main);

  return (
    <section className="flex flex-col gap-4 rounded-2xl bg-bg-elev p-4 shadow-e2">
      <dl className="grid grid-cols-4 gap-2 text-center tabular-nums">
        <div><dt className="text-small text-fg-subtle">Money</dt><dd className="text-subtitle">{n(club.start_tenths - club.spent_tenths)}</dd></div>
        <div><dt className="text-small text-fg-subtle">Max bid</dt><dd className="text-subtitle text-gold">{n(club.max_bid_tenths)}</dd></div>
        <div><dt className="text-small text-fg-subtle">Squad</dt><dd className="text-subtitle">{digits(`${club.signed}/24`, lang)}</dd></div>
        <div><dt className="text-small text-fg-subtle">GK</dt><dd className={`text-subtitle ${club.gk_needed ? "text-warning" : ""}`}>{digits(String(club.gk), lang)}</dd></div>
      </dl>
      {s.gkNeeded > 0 && s.openSlots <= s.gkNeeded ? (
        <p className="rounded-lg bg-warning/10 p-2 text-small text-warning">Your last slots are for goalkeepers.</p>) : null}
      {button(opts.main, "Bid", true)}
      <div className="grid grid-cols-3 gap-2">{button(opts.plus1, "+1")}{button(opts.plus2, "+2")}{button(opts.plus5, "+5")}</div>
      {blocked && blocked.code !== "tooLow" ? <p className="text-small text-fg-muted">{WHY[blocked.code]}{blocked.code === "aboveMax" ? ` (${n(blocked.max)})` : ""}</p> : null}
      <div role="alert">{message ? <p className="text-small text-danger">{message}</p> : null}</div>
    </section>
  );
}
