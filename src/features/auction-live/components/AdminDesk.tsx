"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { auctionAction, type AuctionRpc } from "@/app/admin/auction/actions";
import { parseStepCR } from "../lib/step";
import { useAuction } from "../client/use-auction";
import { L, fill } from "../lib/i18n";
import { formatCR } from "../lib/engine";
import { LotCard } from "./LotCard";
import { ClubSquads } from "./ClubSquads";
import { SalesFeed } from "./SalesFeed";
import { EventLog } from "./EventLog";
import { BidHistory } from "./BidHistory";
import { BidPanel } from "./BidPanel";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { lastSaleOf, newerSaleSince, undoableSales, type SaleId } from "../lib/undo";
import { UndoSalesChoice } from "./UndoSalesChoice";
import { clockCheck, FLAG_MS, type DeviceReport } from "../lib/clock";
import { useServerClock } from "../client/server-clock";

/**
 * Clock check: every page open on the auction reports, through Realtime presence (nothing
 * stored), whether its clock is synced to the server and how tightly. The worst synced page
 * can be off by half its round trip; pages not synced, or possibly over 0.5 s off, are flagged.
 */
function ClockCheck({ devices }: { devices: DeviceReport[] }) {
  const mine = useServerClock();
  const c = clockCheck(devices);
  const s = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
  return (
    <section aria-labelledby="clock-check-heading" className="rounded-xl bg-bg-elev p-4 shadow-e1">
      <h3 id="clock-check-heading" className="text-subtitle font-display">Clock check</h3>
      {c.total === 0 ? (
        <p className="mt-1 text-small text-fg-muted">Waiting for the open pages to report…</p>
      ) : (
        <>
          <p className="mt-1 text-small text-fg tabular-nums">
            {c.total} {c.total === 1 ? "page" : "pages"} open · {c.manager} {c.manager === 1 ? "manager" : "managers"} · {c.viewer} watching · {c.admin} admin
          </p>
          <p className={`text-small tabular-nums ${c.flagged ? "text-warning" : "text-fg-muted"}`}>
            {c.flagged === 0
              ? `All in step: the furthest is within ±${s(c.worstMs)} of the server.`
              : `${c.flagged} ${c.flagged === 1 ? "page is" : "pages are"} not in step (over ±${s(FLAG_MS)} or not synced)${c.managersFlagged ? `, ${c.managersFlagged} of them ${c.managersFlagged === 1 ? "a manager" : "managers"}` : ""}. Others within ±${s(c.worstMs)}. Ask them to reload.`}
          </p>
        </>
      )}
      <p className="mt-1 text-small text-fg-subtle tabular-nums">
        This page: {!mine.ready ? "syncing…" : mine.approx ? "using its own clock" : `within ±${s((mine.rttMs ?? 0) / 2)}`}
      </p>
    </section>
  );
}

/** The admin's live desk: pause/resume, pick, re-queue, undo, finish, settings, bid on behalf. */
export function AdminDesk({ auctionId }: { auctionId: string }) {
  const { snap, serverNow, error: loadError, reload, devices } = useAuction(auctionId, { kind: "admin", watchDevices: true });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [onBehalf, setOnBehalf] = useState("");
  const [fields, setFields] = useState<{ timer: string; step: string; gap: string } | null>(null);
  const [saved, setSaved] = useState(false);
  /** The sale the open "Undo last sale" dialog is about; null while it is closed. */
  const [undoFor, setUndoFor] = useState<SaleId | null>(null);
  /** How many of the latest sales the open undo dialog will undo (1 to MAX_UNDO). */
  const [undoCount, setUndoCount] = useState(1);
  const router = useRouter();
  const status = snap?.auction.status;

  // The server page switches screens on status; refresh when it leaves live/paused (Finish, another tab).
  useEffect(() => {
    if (status && status !== "live" && status !== "paused") router.refresh();
  }, [status, router]);

  if (!snap) {
    return loadError ? (
      <div role="alert" className="flex flex-col items-start gap-2 rounded-xl bg-bg-elev p-4">
        <p className="text-body text-danger">{loadError}</p>
        <button type="button" onClick={reload} className="min-h-11 rounded-xl bg-bg-hover px-4">Try again</button>
      </div>
    ) : <div className="h-64 animate-pulse rounded-2xl bg-bg-elev" />;
  }

  const a = snap.auction;
  if (a.status !== "live" && a.status !== "paused") {
    return <p role="status" className="text-body text-fg-muted">The auction is {a.status} — refreshing…</p>;
  }
  const paused = a.status === "paused";
  const run = async (name: AuctionRpc, args: Record<string, unknown>) => {
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const r = await auctionAction(name, args);
      if (r.error) setError(r.error);
      else router.refresh();
      return !r.error;
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
      return false;
    } finally {
      setBusy(false);
    }
  };
  // The sales that can still be undone, newest first (earlier ones are final), at most MAX_UNDO.
  const undoable = undoableSales(snap.lots, a.undo_floor ?? 0);
  const undoN = Math.max(1, Math.min(undoCount, undoable.length));
  const toUndo = undoable.slice(0, undoN);
  const clubName = (id: string | null) => snap.clubs.find((c) => c.team_id === id)?.name ?? "the club";
  const undoMessage = undoN === 1
    ? fill(L.en.undoConfirm, {
        player: toUndo[0]?.player_name ?? "the player",
        club: clubName(toUndo[0]?.sold_team_id ?? null),
        amount: formatCR(toUndo[0]?.sold_price_tenths ?? 0),
      })
    : "The players go back to the queue and come up again next, in the order they were sold. Their bids are cancelled and the clubs get the money back.";
  // Undo and Finish go through ConfirmAction (spec X2): the error shows in the
  // dialog that asked, and the desk refreshes only when it worked.
  const confirmed = async (name: AuctionRpc, extra: Record<string, unknown> = {}) => {
    const r = await auctionAction(name, { p_auction: a.id, ...extra });
    if (!r.error) {
      setError(null);
      router.refresh();
    }
    return { error: r.error };
  };
  // A sale that landed while the undo dialog was open: Confirm would undo that one instead.
  const newerSale = newerSaleSince(undoFor, lastSaleOf(snap.lots));
  const queued = snap.lots.filter((l) => l.status === "queued").sort((x, y) => x.order_no - y.order_no);
  const unsold = snap.lots.filter((l) => l.status === "unsold").sort((x, y) => x.order_no - y.order_no);

  const f = fields ?? { timer: String(a.timer_seconds), step: (a.step_tenths / 10).toFixed(1), gap: String(a.gap_seconds) };
  const setF = (patch: Partial<typeof f>) => { setSaved(false); setFields({ ...f, ...patch }); };
  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const timer = Number(f.timer), gap = Number(f.gap);
    const step = parseStepCR(f.step);
    if (f.timer.trim() === "" || !Number.isInteger(timer) || timer < 6 || timer > 300)
      return setError("The timer must be a whole number of seconds, 6 to 300.");
    if (f.gap.trim() === "" || !Number.isInteger(gap) || gap < 0 || gap > 30)
      return setError("The gap must be a whole number of seconds, 0 to 30.");
    if (step === null || step < 1 || step > 100) return setError("The bid step must be 0.1 to 10.0 CR, one decimal.");
    if (await run("auction_settings", { p_auction: a.id, p_timer: timer, p_step: step, p_gap: gap })) {
      setFields(null);
      setSaved(true);
    }
  };

  const row = (l: (typeof queued)[number]) => (
    <li key={l.id} className="flex items-center justify-between gap-2 border-t border-border py-1.5">
      <span>
        {l.status === "unsold" ? "Unsold · " : `${l.order_no}. `}{l.player_name ?? "Player"}{" "}
        <span className="text-fg-subtle">{l.position}</span>
        {l.category_id ? (
          <span className="text-fg-subtle"> · {snap.categories.find((c) => c.id === l.category_id)?.name}</span>
        ) : null}
        {a.next_lot_id === l.id ? <span className="ml-2 font-medium text-accent-blue">next</span> : null}
      </span>
      <span className="flex gap-1">
        <button type="button" disabled={!paused || busy} onClick={() => run("auction_pick", { p_lot: l.id })}
          aria-describedby="desk-pick-hint"
          className="min-h-11 rounded bg-bg-hover px-3 disabled:opacity-40">Pick</button>
        {l.status === "unsold" ? (
          <button type="button" disabled={busy} onClick={() => run("auction_requeue", { p_lot: l.id })}
            className="min-h-11 rounded bg-bg-hover px-3 disabled:opacity-40">Re-queue</button>
        ) : null}
      </span>
    </li>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {a.status === "live" ? (
          <button type="button" disabled={busy} onClick={() => run("auction_pause", { p_auction: a.id })}
            className="min-h-11 rounded-xl bg-warning px-8 font-display text-lg text-bg disabled:opacity-50">Pause</button>
        ) : (
          <button type="button" disabled={busy} onClick={() => run("auction_resume", { p_auction: a.id })}
            className="min-h-11 rounded-xl bg-accent-blue px-8 font-display text-lg text-bg disabled:opacity-50">Resume</button>
        )}
        <ConfirmAction
          trigger={
            <button type="button" disabled={busy || undoable.length === 0}
              className="min-h-11 rounded-xl bg-bg-hover px-4 disabled:opacity-50">Undo sales</button>
          }
          title={undoN === 1 ? L.en.undoTitle : `Undo the last ${undoN} sales?`}
          body={undoMessage}
          confirmLabel={undoN === 1 ? L.en.undoAction : `Undo ${undoN} sales`}
          pendingLabel={L.en.undoing}
          onConfirm={() => (undoN === 1 ? confirmed("auction_undo_last") : confirmed("auction_undo_sales", { p_count: undoN }))}
          successMessage={undoN === 1 ? L.en.undoDone : `${undoN} sales undone. The players come up again, in the order they were sold.`}
          onOpenChange={(open) => {
            setUndoFor(open ? lastSaleOf(snap.lots) : null);
            if (open) setUndoCount(1);
          }}
          notice={newerSale ? L.en.undoNewer : undefined}
          confirmDisabled={newerSale}
        >
          <UndoSalesChoice undoable={undoable} count={undoN} onCount={setUndoCount} clubName={clubName} />
        </ConfirmAction>
        <ConfirmAction
          trigger={
            <button type="button" disabled={busy}
              className="min-h-11 rounded-xl bg-bg-hover px-4 disabled:opacity-50">{L.en.finishAction}</button>
          }
          title={L.en.finishTitle}
          body={L.en.finishBody}
          confirmLabel={L.en.finishAction}
          pendingLabel={L.en.finishing}
          onConfirm={() => confirmed("auction_finish")}
        />
        {error ? <p aria-hidden="true" className="flex min-h-11 items-center text-small text-danger">{error}</p> : null}
      </div>
      <p className="text-small text-fg-muted">{paused ? "Paused. Pick the next player, then resume." : "Live. Pause to pick the next player."}</p>
      <div role="alert">{error ? <p className="text-small text-danger">{error}</p> : null}</div>
      <LotCard snap={snap} serverNow={serverNow} lang="en" showCountdownOnPhone />
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-xl bg-bg-elev p-4 shadow-e1 lg:col-span-2">
          <h3 className="text-subtitle font-display">Queue ({queued.length}) · Unsold ({unsold.length})</h3>
          <p id="desk-pick-hint" className="text-small text-fg-muted">{paused ? "Pick any player to come up next." : "Pause first to pick"}</p>
          <ul className="mt-2 max-h-96 overflow-y-auto text-small">
            {queued.map(row)}
            {unsold.length ? <li className="border-t border-border pt-2 text-fg-subtle">Unsold</li> : null}
            {unsold.map(row)}
          </ul>
        </section>
        <div className="flex flex-col gap-4">
          <ClockCheck devices={devices} />
          <BidHistory snap={snap} lang="en" />
          <section className="rounded-xl bg-bg-elev p-4 shadow-e1">
            <h3 className="text-subtitle font-display">Bid on behalf</h3>
            <label htmlFor="desk-onbehalf" className="sr-only">Club to bid for</label>
            <select id="desk-onbehalf" value={onBehalf} onChange={(e) => setOnBehalf(e.target.value)}
              className="mt-2 min-h-11 w-full rounded-md bg-bg-hover p-2">
              <option value="">Choose a club…</option>
              {snap.clubs.map((c) => <option key={c.team_id} value={c.team_id}>{c.name}</option>)}
            </select>
            {onBehalf ? (
              <div className="mt-3">
                <BidPanel snap={snap} teamId={onBehalf} lang="en" serverNow={serverNow}
                  onBid={async (lotId, amount) => (await auctionAction("auction_place_bid", { p_lot: lotId, p_amount: amount, p_team: onBehalf })).error ?? null} />
              </div>
            ) : null}
          </section>
          <form onSubmit={saveSettings} className="rounded-xl bg-bg-elev p-4 shadow-e1">
            <h3 className="text-subtitle font-display">Settings</h3>
            <p className="text-small text-fg-muted">Changes take effect from the next player.</p>
            <div className="mt-2 grid grid-cols-3 gap-2 text-small">
              <label className="flex flex-col gap-1">Timer (s)
                <input inputMode="numeric" value={f.timer} onChange={(e) => setF({ timer: e.target.value })} className="min-h-11 rounded-md bg-bg-hover p-2" /></label>
              <label className="flex flex-col gap-1">Step (CR)
                <input inputMode="decimal" value={f.step} onChange={(e) => setF({ step: e.target.value })} className="min-h-11 rounded-md bg-bg-hover p-2" /></label>
              <label className="flex flex-col gap-1">Gap (s)
                <input inputMode="numeric" value={f.gap} onChange={(e) => setF({ gap: e.target.value })} className="min-h-11 rounded-md bg-bg-hover p-2" /></label>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <button type="submit" disabled={busy} className="min-h-11 rounded-xl bg-bg-hover px-4 disabled:opacity-50">Save settings</button>
              {saved ? <span role="status" className="text-small text-fg-muted">Saved. Applies from the next player.</span> : null}
            </div>
          </form>
        </div>
      </div>
      <ClubSquads snap={snap} lang="en" />
      <div className="grid gap-4 lg:grid-cols-2">
        <SalesFeed snap={snap} lang="en" />
        <EventLog snap={snap} />
      </div>
    </div>
  );
}
