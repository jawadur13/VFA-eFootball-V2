"use client";
import { useEffect, useState } from "react";
import { browserClient } from "@/lib/supabase-browser";
import { formatCR } from "../lib/engine";
import type { Snapshot } from "../lib/snapshot";

type Event = { id: string; kind: string; lot_id: string | null; team_id: string | null; payload: { price_tenths?: number } | null; at: string };

const LABEL: Record<string, string> = {
  start: "Started", pause: "Paused", resume: "Resumed", sold: "Sold", unsold: "Unsold", undo: "Sale undone",
  pick: "Picked to come up next", requeue: "Back in the queue", withdraw: "Withdrawn", finish: "Finished",
  reopen: "Reopened", confirm: "Squads confirmed", end_of_queue: "The queue ran out", settings: "Settings changed",
};

/**
 * The admin's event log: what happened and when (sold, unsold, pause, resume, undo, pick …),
 * the latest first. auction_events is readable but not broadcast, so it is read again
 * shortly after anything in the snapshot that could add an event changes.
 */
export function EventLog({ snap }: { snap: Snapshot }) {
  const [events, setEvents] = useState<Event[] | null>(null);
  const [failed, setFailed] = useState(false);
  const a = snap.auction;
  const decided = snap.lots.filter((l) => l.status === "sold" || l.status === "unsold").length;
  // Anything that could come with a new event: status, the player on sale, the pick, a sale.
  const key = `${a.status}|${a.current_lot_id}|${a.next_lot_id}|${decided}`;

  useEffect(() => {
    let dead = false;
    const t = setTimeout(() => {
      void Promise.resolve(browserClient().from("auction_events").select("id, kind, lot_id, team_id, payload, at")
        .eq("auction_id", a.id).order("at", { ascending: false }).limit(40))
        .then(({ data, error }) => {
          if (dead) return;
          if (error) { setFailed(true); return; }
          setFailed(false);
          setEvents((data ?? []) as Event[]);
        }, () => { if (!dead) setFailed(true); });
    }, 400);
    return () => { dead = true; clearTimeout(t); };
  }, [a.id, key]);

  const player = (id: string | null) => snap.lots.find((l) => l.id === id)?.player_name;
  const club = (id: string | null) => snap.clubs.find((c) => c.team_id === id)?.name;
  const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

  return (
    <section aria-labelledby="event-log-heading" className="flex min-w-0 flex-col gap-2 rounded-xl bg-bg-elev p-4 shadow-e1">
      <h3 id="event-log-heading" className="text-subtitle font-display">Event log</h3>
      {failed ? <p className="text-small text-warning">Could not load the log. It retries with the next change.</p> : null}
      {events === null ? <p className="text-small text-fg-muted">Loading…</p> : events.length === 0 ? (
        <p className="text-small text-fg-muted">Nothing yet.</p>
      ) : (
        <ol className="flex max-h-96 flex-col divide-y divide-border/50 overflow-y-auto overscroll-y-contain text-small">
          {events.map((e) => {
            const who = [player(e.lot_id), club(e.team_id)].filter(Boolean).join(" → ");
            const price = typeof e.payload?.price_tenths === "number" ? ` · ${formatCR(e.payload.price_tenths)} CR` : "";
            return (
              <li key={e.id} className="flex min-h-9 min-w-0 items-baseline gap-3 py-1.5">
                <span className="w-16 shrink-0 tabular-nums text-fg-subtle">{time(e.at)}</span>
                <span className="min-w-0 break-words">
                  <span className="font-medium text-fg">{LABEL[e.kind] ?? e.kind}</span>
                  {who || price ? <span className="text-fg-muted"> · {who}{price}</span> : null}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
