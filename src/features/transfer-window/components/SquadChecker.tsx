"use client";

import { Check, Minus, Plus, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { MIN_SQUAD, squadAfter } from "../rules";

function Stepper({ label, value, onChange, min, max }: {
  label: string; value: number; onChange: (n: number) => void; min: number; max: number;
}) {
  const btn =
    "grid size-11 place-items-center rounded-lg bg-bg-raised text-fg-body hover:bg-bg-hover disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-small text-fg-subtle">{label}</span>
      <div className="flex items-center gap-2" role="group" aria-label={label}>
        <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={`${label}: one fewer`}>
          <Minus className="size-4" aria-hidden="true" />
        </button>
        <span className="min-w-10 text-center font-display text-title tabular-nums text-fg">{value}</span>
        <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={`${label}: one more`}>
          <Plus className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/** Try a deal against the 24-player minimum. Nothing is saved. */
export function SquadChecker() {
  const [size, setSize] = useState(25);
  const [out, setOut] = useState(2);
  const [incoming, setIncoming] = useState(0);
  const { after, ok } = squadAfter(size, out, incoming);
  const scale = Math.max(32, size + incoming, MIN_SQUAD + 4);
  const pct = (n: number) => `${Math.min(100, (Math.max(0, n) / scale) * 100)}%`;

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Stepper label="Squad now" value={size} onChange={setSize} min={MIN_SQUAD} max={40} />
        <Stepper label="Players out" value={out} onChange={setOut} min={0} max={10} />
        <Stepper label="Players in" value={incoming} onChange={setIncoming} min={0} max={10} />
      </div>

      <div className="flex flex-col gap-2">
        <div className="relative h-4 overflow-visible rounded-full bg-bg-raised" aria-hidden="true">
          <span
            className={cn("absolute inset-y-0 left-0 rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none", ok ? "bg-success" : "bg-danger")}
            style={{ width: pct(after) }}
          />
          <span className="absolute -top-1.5 -bottom-1.5 w-0.5 rounded bg-fg" style={{ left: pct(MIN_SQUAD) }} />
        </div>
        <div className="relative h-5 text-small text-fg-subtle" aria-hidden="true">
          <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: pct(MIN_SQUAD) }}>Minimum {MIN_SQUAD}</span>
        </div>
      </div>

      <div
        aria-live="polite"
        className={cn(
          "flex items-start gap-3 rounded-xl p-4",
          ok ? "bg-success/15 text-badge-success-fg" : "bg-danger/15 text-badge-danger-fg",
        )}
      >
        {ok ? <Check className="mt-0.5 size-5 shrink-0" aria-hidden="true" /> : <X className="mt-0.5 size-5 shrink-0" aria-hidden="true" />}
        <p className="text-body">
          <strong className="font-medium">{size} − {out} + {incoming} = {after} players. </strong>
          {ok
            ? "The deal can go ahead."
            : `Below ${MIN_SQUAD}: this deal would be cancelled. Bring ${MIN_SQUAD - after} more player${MIN_SQUAD - after === 1 ? "" : "s"} in, or let fewer go.`}
        </p>
      </div>
    </div>
  );
}
