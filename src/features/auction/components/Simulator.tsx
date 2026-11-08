"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useI18n } from "../i18n/context";
import type { Sim, Flash } from "../hooks/useSimulator";
import { PLAYERS } from "../data/players";
import {
  MIN_SQUAD,
  acquired,
  maxBid,
  minimumReached,
  keptCost,
  openSlots,
  preview,
  remainingTotal,
  reserved,
  totalSpent,
  validateBid,
  type TeamState,
} from "../lib/auction";
import { BudgetBar, CR, Legend, Num, SectionHead, cx } from "./ui";

/* ---------- message rendering (language-reactive) ---------- */
function useMessage(flash: Flash): { tone: "ok" | "err" | "info"; text: string } | null {
  const { t, n } = useI18n();
  if (!flash) return null;
  if (flash.kind === "success") return { tone: "ok", text: t.sim.success(flash.name, n(flash.price)) };
  if (flash.kind === "loaded") return { tone: "info", text: t.sim.loaded(flash.scenario) };
  const e = flash.error;
  const text = e.code === "aboveMax" ? t.sim.errors.aboveMax(n(e.max)) : t.sim.errors[e.code];
  return { tone: "err", text };
}

function Panel({ title, children, className, aside }: { title: string; children: ReactNode; className?: string; aside?: ReactNode }) {
  return (
    <div className={cx("rounded-xl bg-auc-elev p-4 sm:p-6", className)}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="display text-base font-semibold">{title}</h3>
        {aside}
      </div>
      {children}
    </div>
  );
}

/** Real names, or "Draft pick N" for the placeholder direct-signing picks. */
function useDisplayName() {
  const { t, n } = useI18n();
  return (name: string) => (name.startsWith("#draft") ? t.keep.draftPick(n(Number(name.slice(6)))) : name);
}

/* ---------- step 0: retention / direct signing ---------- */
function KeepControl({ sim }: { sim: Sim }) {
  const { t, n } = useI18n();
  const { keep, setKeep, playing } = sim;
  const seg = "flex-1 rounded-md px-2 py-2 text-[13px] font-semibold transition-colors";
  return (
    <fieldset disabled={playing} className="mb-6 min-w-0 rounded-lg bg-auc-raised/40 p-3 ring-1 ring-auc-keep/30 disabled:opacity-60">
      <legend className="sr-only">{t.sim.keepStep}</legend>
      <p className="mb-2 text-sm font-semibold text-auc-fg" aria-hidden>
        {t.sim.keepStep}
      </p>
      <div className="flex gap-1 rounded-lg bg-auc-bg p-1">
        {(["retain", "direct"] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={keep.mode === m}
            onClick={() => keep.mode !== m && setKeep({ mode: m, count: keep.count })}
            className={cx(seg, keep.mode === m ? "bg-auc-keep text-auc-bg" : "text-auc-muted hover:bg-auc-elev hover:text-auc-fg")}
          >
            {m === "retain" ? t.sim.keepExisting : t.sim.keepNew}
          </button>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-3">
        <span className="shrink-0 text-[13px] text-auc-subtle">{t.sim.keepCount}</span>
        <div className="flex flex-1 gap-1">
          {[0, 1, 2].map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={keep.count === c}
              onClick={() => keep.count !== c && setKeep({ mode: keep.mode, count: c })}
              className={cx(
                seg,
                "tnum leading-tight",
                keep.count === c ? "bg-auc-keep/20 text-auc-fg ring-1 ring-auc-keep" : "bg-auc-bg text-auc-muted hover:bg-auc-elev hover:text-auc-fg",
              )}
            >
              <span className="display block text-base font-bold">{n(c)}</span>
              <span className="block text-[13px] font-medium text-auc-muted">{n(100 - [0, 6, 18][c])} CR</span>
            </button>
          ))}
        </div>
      </div>
      <p className="mt-2 text-small text-auc-subtle">{t.sim.keepNote}</p>
    </fieldset>
  );
}

/* ---------- bidding desk ---------- */
function Desk({ sim }: { sim: Sim }) {
  const { t, n } = useI18n();
  const { state, playing } = sim;
  const max = maxBid(state);
  const done = max < 1; // no money left to bid with
  const [selected, setSelected] = useState<string>("");
  const [custom, setCustom] = useState("");
  const [bidText, setBidText] = useState("10");
  const [shake, setShake] = useState(0);

  const name = custom.trim() || selected;
  const bid = bidText.trim() === "" ? NaN : Number(bidText);
  const signedNames = useMemo(
    () => new Set([...state.kept.map((k) => k.player), ...state.history.map((h) => h.player)].map((s) => s.toLowerCase())),
    [state.kept, state.history],
  );

  // keep the bid inside the new range after each purchase / reset
  // (adjusted while rendering, React's pattern for state that follows a value)
  const [lastMax, setLastMax] = useState(max);
  if (lastMax !== max) {
    setLastMax(max);
    const v = Number(bidText);
    if (Number.isFinite(v) && max !== 0) {
      if (v > max) setBidText(String(max));
      else if (v < 1) setBidText("1");
    }
  }

  // clear the selection once that player is signed
  if (selected && signedNames.has(selected.toLowerCase())) setSelected("");

  const liveErr = done ? null : validateBid(state, bid);
  const pv = preview(state, bid);

  const submit = () => {
    if (playing) return;
    const ok = sim.buy(name, bid);
    if (ok) {
      setCustom("");
      setSelected("");
    } else setShake((s) => s + 1);
  };

  const fill = max > 1 && Number.isFinite(bid) ? Math.min(100, Math.max(0, ((bid - 1) / (max - 1)) * 100)) : max === 1 ? 100 : 0;

  return (
    <Panel title={t.sim.deskTitle}>
      <KeepControl sim={sim} />
      <fieldset disabled={playing || done} className="min-w-0 disabled:opacity-60">
        <legend className="mb-2 text-sm font-semibold text-auc-fg">{t.sim.pick}</legend>
        <ul className="grid max-h-[17.5rem] grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2" role="listbox" aria-label={t.sim.pick}>
          {PLAYERS.map((p) => {
            const isSigned = signedNames.has(p.name.toLowerCase());
            const isSel = !custom.trim() && selected === p.name;
            return (
              <li key={p.name} role="option" aria-selected={isSel}>
                <button
                  type="button"
                  disabled={isSigned}
                  onClick={() => {
                    setSelected(p.name);
                    setCustom("");
                  }}
                  className={cx(
                    "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors",
                    isSel ? "bg-auc-auction/15 ring-1 ring-auc-auction" : "bg-auc-raised/50 hover:bg-auc-hover",
                    isSigned && "cursor-not-allowed opacity-40",
                  )}
                >
                  <span className="w-10 shrink-0 rounded bg-auc-brand px-1 py-0.5 text-center text-[13px] font-bold text-auc-subtle">{p.pos}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-auc-fg" title={p.name}>
                      {p.name}
                    </span>
                    <span className="block truncate text-[13px] text-auc-subtle">
                      {isSigned ? (
                        <span className="text-auc-protect">✓ {t.sim.signed}</span>
                      ) : p.highlighted ? (
                        <span className="text-auc-gold">★ {t.sim.highlighted}</span>
                      ) : (
                        p.club
                      )}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <label className="mt-3 block text-[13px] text-auc-subtle" htmlFor="custom-name">
          {t.sim.custom}
        </label>
        <input
          id="custom-name"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          placeholder={t.sim.customPlaceholder}
          maxLength={40}
          autoComplete="off"
          className="mt-1 w-full rounded-lg border border-auc-input bg-auc-bg px-3 py-2 text-sm text-auc-fg placeholder:text-auc-subtle/70"
        />

        <div className="mt-6 flex items-baseline justify-between gap-3">
          <label htmlFor="bid" className="text-sm font-semibold text-auc-fg">
            {t.sim.bid}
          </label>
          <span className="text-[13px] text-auc-subtle">
            {t.sim.min} {n(done ? 0 : 1)} · {t.sim.max} <b className="text-auc-gold">{n(max)}</b> CR
          </span>
        </div>

        <div className="mt-3 flex items-center gap-3">
          <div className={cx("flex items-center rounded-lg border bg-auc-bg", liveErr ? "border-auc-danger" : "border-auc-input")}>
            <input
              id="bid"
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={bidText}
              aria-label={t.sim.bidInput}
              aria-invalid={!!liveErr}
              aria-describedby="bid-msg"
              onChange={(e) => setBidText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              className="display tnum w-20 bg-transparent py-2 pl-3 text-2xl font-bold text-auc-fg outline-none"
            />
            <span className="pr-3 text-sm font-semibold text-auc-subtle">CR</span>
          </div>
          <div className="flex gap-1.5">
            {[
              { l: t.sim.quickMin, v: 1 },
              { l: "+5", v: Math.min(max, (Number.isFinite(bid) ? bid : 0) + 5) },
              { l: t.sim.quickMax, v: max },
            ].map((q) => (
              <button
                key={q.l}
                type="button"
                onClick={() => setBidText(String(Math.max(1, q.v)))}
                className="rounded-md bg-auc-raised px-2.5 py-2 text-[13px] font-semibold text-auc-fg transition hover:bg-auc-hover"
              >
                {q.l}
              </button>
            ))}
          </div>
        </div>

        <input
          type="range"
          className="bid-range mt-3"
          min={1}
          max={Math.max(1, max)}
          step={1}
          value={Number.isFinite(bid) ? Math.min(Math.max(bid, 1), Math.max(1, max)) : 1}
          onChange={(e) => setBidText(e.target.value)}
          aria-label={t.sim.bidInput}
          style={{ ["--fill" as string]: `${fill}%` }}
        />

        <div id="bid-msg" className="mt-2 min-h-[2.75rem] text-sm">
          {liveErr ? (
            <p className="text-auc-danger">
              {liveErr.code === "aboveMax" ? t.sim.errors.aboveMax(n(liveErr.max)) : t.sim.errors[liveErr.code]}
            </p>
          ) : pv ? (
            <p className="text-auc-muted">
              <span className="text-auc-subtle">{t.sim.previewTitle}: </span>
              {pv.fromReserve ? t.sim.previewSplit(n(bid - 1)) : t.sim.previewExtra(n(bid))}
              <br />
              <span className="tnum">
                {t.sim.stats.auction} <b className="text-auc-auction">{n(state.additional)} → {n(pv.additional)}</b> · {t.sim.stats.maxNext}{" "}
                <b className="text-auc-gold">{n(pv.maxBid)}</b>
              </span>
            </p>
          ) : null}
        </div>

        <button
          key={shake}
          type="button"
          onClick={submit}
          className={cx(
            "mt-2 w-full rounded-lg bg-auc-gold px-4 py-3.5 text-base font-bold text-auc-bg shadow-[0_4px_12px_rgb(0_0_0/0.34)] transition hover:brightness-105 active:translate-y-px disabled:cursor-not-allowed disabled:bg-auc-raised disabled:text-auc-subtle",
            shake > 0 && "shake",
          )}
        >
          {done ? t.sim.buyDisabled : t.sim.buyFor(Number.isFinite(bid) ? n(bid) : "–")}
        </button>
      </fieldset>
    </Panel>
  );
}

/* ---------- ledger ---------- */
function SquadGrid({ state }: { state: TeamState }) {
  const { t, n } = useI18n();
  const display = useDisplayName();
  const entries = [
    ...state.kept.map((k, i) => ({ key: `k-${i}-${k.player}`, name: display(k.player), price: k.cut, kept: true })),
    ...state.history.map((h) => ({ key: `p-${h.id}-${h.player}`, name: h.player, price: h.price, kept: false })),
  ];
  const total = Math.max(MIN_SQUAD, acquired(state));
  const extra = Math.max(0, acquired(state) - MIN_SQUAD);
  const initialsOf = (name: string) => {
    const w = name.split(/\s+/).filter(Boolean);
    return (w.length > 1 ? w[0][0] + w[w.length - 1][0] : name.slice(0, 2)).toUpperCase();
  };
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold text-auc-fg">{t.sim.squad}</span>
        <span className="display tnum text-right font-bold text-auc-fg">
          <Num value={acquired(state)} />{" "}
          <span className="text-[13px] font-semibold text-auc-subtle">
            · {t.sim.minLabel} {n(MIN_SQUAD)}
            {extra > 0 && <span className="text-auc-gold"> · +{n(extra)} {t.sim.extra}</span>}
          </span>
        </span>
      </div>
      <ol className="grid grid-cols-6 gap-1.5 sm:grid-cols-8">
        {Array.from({ length: total }, (_, i) => {
          const p = entries[i];
          const isExtra = i >= MIN_SQUAD;
          return (
            <li
              key={p ? p.key : `e-${i}`}
              title={p ? `${p.name} · ${p.kept ? "−" : ""}${n(p.price)} CR` : undefined}
              className={cx(
                "flex aspect-[4/3.4] flex-col items-center justify-center rounded-md text-center leading-none",
                p
                  ? cx(
                      "slot-in ring-1",
                      p.kept ? "bg-auc-keep/20 ring-auc-keep/70" : isExtra ? "bg-auc-gold/15 ring-auc-gold/60" : "bg-auc-auction/20 ring-auc-auction/60",
                    )
                  : "border border-dashed border-auc-protect/45 bg-auc-protect/[0.06]",
              )}
            >
              {p ? (
                <>
                  <span className="display text-[13px] font-bold text-auc-fg">{initialsOf(p.name)}</span>
                  <span className={cx("tnum mt-1 text-[13px] font-semibold", p.kept ? "text-auc-keep" : "text-auc-gold")}>
                    {p.kept ? "−" : ""}
                    {n(p.price)}
                  </span>
                </>
              ) : (
                <span className="tnum text-[13px] font-semibold text-auc-protect/80">{n(1)}</span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Ledger({ sim }: { sim: Sim }) {
  const { t, n } = useI18n();
  const display = useDisplayName();
  const { state, keep } = sim;
  const power = maxBid(state);
  const cut = keptCost(state);
  // Starts at 1 so the first change of bidding power is the first pulse.
  const [pulseKey, setPulseKey] = useState(1);
  const [lastPower, setLastPower] = useState(power);
  if (lastPower !== power) {
    setLastPower(power);
    setPulseKey((k) => k + 1);
  }

  return (
    <Panel
      title={t.sim.ledgerTitle}
      aside={
        <button
          type="button"
          onClick={sim.reset}
          className="rounded-md px-2.5 py-1.5 text-[13px] font-semibold text-auc-fg ring-1 ring-auc-input transition hover:bg-auc-raised"
        >
          ↺ {t.sim.reset}
        </button>
      }
    >
      <div key={pulseKey} className={cx("rounded-lg bg-auc-brand p-4 ring-1 ring-auc-gold/30", pulseKey > 1 && "pulse-gold")}>
        <p className="text-[13px] font-semibold uppercase tracking-wider text-auc-subtle">{t.sim.power}</p>
        <p className="display mt-1 text-5xl font-extrabold text-auc-gold sm:text-6xl">
          <Num value={power} />
          <CR />
        </p>
        <p className="tnum mt-1 text-sm text-auc-muted">
          ={" "}
          <span className="text-auc-auction">
            {minimumReached(state) ? t.sim.powerFormulaFree(n(state.additional)) : t.sim.powerFormula(n(state.additional))}
          </span>
        </p>
      </div>

      {state.kept.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-1.5 text-[13px]">
          <span className="mr-1 text-auc-subtle">{t.sim.keptList}:</span>
          {state.kept.map((k) => (
            <span key={k.player} className="tnum rounded-md bg-auc-keep/15 px-2 py-1 text-auc-body ring-1 ring-auc-keep/40">
              {display(k.player)} <b className="text-auc-keep">−{n(k.cut)} CR</b>
            </span>
          ))}
          <span className="text-auc-subtle">· {keep.mode === "retain" ? t.keep.keptTag : t.keep.directTag}</span>
        </div>
      )}

      <div className="mt-5">
        <BudgetBar cut={cut} spent={totalSpent(state)} auction={state.additional} protectedCr={reserved(state)} size="md" />
        <div className="mt-2">
          <Legend
            items={[
              ...(cut ? [{ color: "var(--auc-keep)", label: `${t.sim.barCut} ${n(cut)}` }] : []),
              { color: "", label: `${t.sim.barSpent} ${n(totalSpent(state))}`, hatch: true },
              { color: "var(--auc-auction)", label: `${t.sim.barAuction} ${n(state.additional)}` },
              { color: "var(--auc-protect)", label: `${t.sim.barProtected} ${n(reserved(state))}` },
            ]}
          />
        </div>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { l: t.sim.stats.left, v: remainingTotal(state), c: "text-auc-fg" },
          { l: t.sim.stats.auction, v: state.additional, c: "text-auc-auction" },
          { l: t.sim.stats.protected, v: reserved(state), c: "text-auc-protect" },
          { l: t.sim.stats.spent, v: totalSpent(state), c: "text-auc-muted" },
        ].map((s) => (
          <div key={s.l} className="rounded-lg bg-auc-raised/50 px-3 py-2.5">
            <dt className="text-[13px] leading-tight text-auc-subtle">{s.l}</dt>
            <dd className={cx("display mt-1 text-xl font-bold", s.c)}>
              <Num value={s.v} />
              <CR />
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-5">
        <SquadGrid state={state} />
      </div>
    </Panel>
  );
}

function History({ state, mode }: { state: TeamState; mode: "retain" | "direct" }) {
  const { t, n } = useI18n();
  const display = useDisplayName();
  const rows = [...state.history].reverse();
  const keptRows = [...state.kept].reverse();
  return (
    <Panel title={t.sim.history}>
      {rows.length === 0 && keptRows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-auc-line px-4 py-6 text-center text-sm text-auc-subtle">{t.sim.empty}</p>
      ) : (
        <div className="max-h-80 overflow-auto rounded-lg">
          <table className="w-full min-w-[34rem] text-left text-sm">
            <thead className="sticky top-0 bg-[#0b1735] text-[13px] uppercase tracking-wider text-auc-subtle">
              <tr>
                {t.sim.cols.map((c, i) => (
                  <th key={c} scope="col" className={cx("px-3 py-2.5 font-semibold", i >= 2 && "text-right")}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="tnum">
              {rows.map((r, i) => (
                <tr key={r.id} className={cx("border-t border-auc-line/60 bg-[#0f1f45]", i === 0 && "coin-drop")}>
                  <td className="px-3 py-2.5 text-auc-subtle">{n(r.id)}</td>
                  <td className="px-3 py-2.5 font-medium text-auc-fg">{r.player}</td>
                  <td className="px-3 py-2.5 text-right font-bold text-auc-gold">{n(r.price)}</td>
                  <td className="px-3 py-2.5 text-right text-auc-auction">−{n(r.fromAdditional)}</td>
                  <td className="px-3 py-2.5 text-right text-auc-protect">−{n(r.fromReserve)}</td>
                  <td className="px-3 py-2.5 text-right font-semibold text-auc-fg">{n(r.maxBidAfter)}</td>
                </tr>
              ))}
              {keptRows.map((k) => (
                <tr key={k.player} className="border-t border-auc-line/60 bg-auc-keep/[0.07]">
                  <td className="px-3 py-2.5 text-auc-keep">★</td>
                  <td className="px-3 py-2.5 font-medium text-auc-fg">
                    {display(k.player)}{" "}
                    <span className="ml-1 rounded bg-auc-keep/20 px-1.5 py-0.5 text-[13px] font-semibold text-auc-keep">
                      {mode === "retain" ? t.keep.keptTag : t.keep.directTag}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-bold text-auc-keep">−{n(k.cut)}</td>
                  <td className="px-3 py-2.5 text-right text-auc-subtle">–</td>
                  <td className="px-3 py-2.5 text-right text-auc-subtle">–</td>
                  <td className="px-3 py-2.5 text-right text-auc-subtle">–</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

export function Simulator({ sim }: { sim: Sim }) {
  const { t } = useI18n();
  const msg = useMessage(sim.flash);
  const { state, playing } = sim;

  return (
    <section id="simulator" className="board-grid relative border-y border-auc-line/60 bg-bg">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
        <SectionHead kicker={t.sim.kicker} title={t.sim.title} lead={t.sim.lead} />

        <div aria-live="polite" className="mt-8 min-h-[3rem]">
          {playing ? (
            <p className="rounded-lg bg-auc-brand-2 px-4 py-3 text-sm text-auc-fg">{t.sim.playing}</p>
          ) : msg ? (
            <p
              key={sim.flash?.id}
              role={msg.tone === "err" ? "alert" : "status"}
              className={cx(
                "coin-drop rounded-lg px-4 py-3 text-sm font-medium",
                msg.tone === "ok" && "bg-auc-protect/12 text-auc-protect ring-1 ring-auc-protect/40",
                msg.tone === "err" && "bg-auc-danger/10 text-auc-danger ring-1 ring-auc-danger/40",
                msg.tone === "info" && "bg-auc-auction/12 text-auc-auction ring-1 ring-auc-auction/40",
              )}
            >
              {msg.text}
              {msg.tone === "ok" && openSlots(state) > 0 && state.additional === 0 && (
                <span className="block text-small text-auc-muted">{t.sim.zero}</span>
              )}
              {msg.tone !== "err" && acquired(state) === MIN_SQUAD && maxBid(state) > 0 && (
                <span className="block text-small text-auc-muted">{t.sim.complete}</span>
              )}
              {msg.tone !== "err" && maxBid(state) === 0 && <span className="block text-small text-auc-muted">{t.sim.finished}</span>}
            </p>
          ) : null}
        </div>

        <div className="mt-2 grid gap-4 lg:grid-cols-[1fr_1.05fr]">
          <Desk sim={sim} />
          <Ledger sim={sim} />
        </div>
        <div className="mt-4">
          <History state={state} mode={sim.keep.mode} />
        </div>
      </div>
    </section>
  );
}
