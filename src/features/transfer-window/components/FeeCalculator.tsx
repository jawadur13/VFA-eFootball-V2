"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import { DIRECT_FEE_RATE, managementFee, splitFee, SWAP_FEE_TK, tk, type DealType } from "../rules";

const PRESETS = [20, 40, 100];

/**
 * Try a deal: the management fee it carries, and how the two clubs might
 * split it. Nothing is saved; it is an example to play with.
 */
export function FeeCalculator() {
  const [type, setType] = useState<DealType>("direct");
  const [fee, setFee] = useState("40");
  const [share, setShare] = useState(50);
  const id = useId();
  const amount = Number(fee);
  const mgmt = managementFee(type, amount);
  const [first, second] = splitFee(mgmt, share);
  const names: [string, string] = type === "direct" ? ["Buying club", "Selling club"] : ["Club A", "Club B"];

  return (
    <div className="flex flex-col gap-5">
      <div role="radiogroup" aria-label="Type of deal" className="grid grid-cols-2 gap-2 rounded-xl bg-bg-raised p-1">
        {(["direct", "swap"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={type === t}
            onClick={() => setType(t)}
            className={cn(
              "min-h-11 rounded-lg px-3 text-body font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              type === t ? "bg-bg-elev text-fg shadow-e1" : "text-fg-muted hover:text-fg",
            )}
          >
            {t === "direct" ? "Direct buy / sell" : "Player swap"}
          </button>
        ))}
      </div>

      {type === "direct" ? (
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-fee`} className="text-body text-fg-body">Agreed transfer fee</label>
          <div className="flex flex-wrap items-center gap-2">
            <span className="relative">
              <input
                id={`${id}-fee`}
                inputMode="decimal"
                value={fee}
                onChange={(e) => setFee(e.target.value.replace(/[^0-9.]/g, ""))}
                className="min-h-11 w-36 rounded-lg border border-input bg-bg px-3 pr-11 text-body tabular-nums text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              />
              <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-small text-fg-subtle">TK</span>
            </span>
            {PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setFee(String(p))}
                className="min-h-11 rounded-lg bg-bg-raised px-3 text-small text-fg-body tabular-nums hover:bg-bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {p} TK
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-body text-fg-body">
          A swap carries a fixed fee of <strong className="text-fg">{SWAP_FEE_TK} TK</strong>, whichever players change clubs.
        </p>
      )}

      <div aria-live="polite" className="flex flex-col gap-1 rounded-xl bg-bg-raised p-4">
        <span className="text-small text-fg-subtle">Management fee</span>
        <span className="font-display text-[2rem] leading-tight text-fg tabular-nums">{tk(mgmt)}</span>
        <span className="text-small text-fg-muted">
          {type === "direct"
            ? amount > 0
              ? `${DIRECT_FEE_RATE * 100}% of ${tk(amount)}`
              : "Enter the fee the clubs agreed"
            : "Fixed for every swap"}
        </span>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-share`} className="text-body text-fg-body">
          Who pays it? The clubs decide.
        </label>
        <input
          id={`${id}-share`}
          type="range"
          min={0}
          max={100}
          step={25}
          value={share}
          onChange={(e) => setShare(Number(e.target.value))}
          aria-valuetext={`${names[0]} ${share}%, ${names[1]} ${100 - share}%`}
          className="h-11 w-full accent-[var(--brand-accent-blue)]"
        />
        <div className="grid grid-cols-2 gap-2 tabular-nums" aria-live="polite">
          <span className="flex flex-col rounded-lg bg-bg-raised p-3">
            <span className="text-small text-fg-subtle">{names[0]} · {share}%</span>
            <span className="font-medium text-fg">{tk(first)}</span>
          </span>
          <span className="flex flex-col rounded-lg bg-bg-raised p-3 text-right">
            <span className="text-small text-fg-subtle">{names[1]} · {100 - share}%</span>
            <span className="font-medium text-fg">{tk(second)}</span>
          </span>
        </div>
      </div>
    </div>
  );
}
