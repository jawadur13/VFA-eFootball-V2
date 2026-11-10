"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCR } from "@/features/auction-live/lib/engine";
import { confirmAuction, reopenAuction } from "./review-actions";

export type ReviewClub = {
  teamId: string;
  name: string;
  signed: number;
  gk: number;
  startTenths: number;
  spentTenths: number;
};
export type ReviewLot = {
  id: string;
  teamId: string;
  name: string;
  position: string;
  kept: boolean;
  priceTenths: number | null;
  keepRank: number | null;
};

export type ReviewRelease = { teamId: string; name: string; retired: boolean };

const POS = ["GK", "DF", "MF", "FW"];

export function AuctionReview({
  auctionId,
  seasonName,
  status,
  clubs,
  lots,
  releases,
  notSoldCount,
  neverCameUp,
  confirmedCounts,
}: {
  auctionId: string;
  seasonName: string;
  status: "finished" | "confirmed";
  clubs: ReviewClub[];
  lots: ReviewLot[];
  releases: ReviewRelease[];
  notSoldCount: number;
  neverCameUp: number;
  confirmedCounts: { players: number; spells: number; released: number | null } | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ players: number; spells: number; released: number | null } | null>(confirmedCounts);
  const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const [typed, setTyped] = useState("");

  const phrase = `CONFIRM ${seasonName.toUpperCase()}`;
  const confirmed = status === "confirmed";

  const short = clubs.filter((c) => c.signed < 24);
  const noGk = clubs.filter((c) => c.gk < 2);
  const warnings = [
    short.length > 0
      ? { key: "short", text: `Below 24 players: ${short.map((c) => `${c.name} (${c.signed})`).join(", ")}.` }
      : null,
    noGk.length > 0
      ? { key: "gk", text: `Fewer than 2 goalkeepers: ${noGk.map((c) => `${c.name} (${c.gk})`).join(", ")}.` }
      : null,
    notSoldCount > 0
      ? {
          key: "unsold",
          text: `${notSoldCount} player${notSoldCount === 1 ? " was" : "s were"} not sold${neverCameUp > 0 ? ` (${neverCameUp} never came up)` : ""}. They are not added to a squad (and are released if at a participating club).`,
        }
      : null,
  ].filter((w): w is { key: string; text: string } => w !== null);

  const allTicked = warnings.every((w) => ticked[w.key]);
  const phraseOk = typed.trim().toUpperCase() === phrase;
  const canConfirm = allTicked && phraseOk && !pending;

  // Reopening is asked first: it puts a finished auction back to paused for
  // everyone watching. The dialog shows any error; success refreshes the page.
  async function back() {
    const r = await reopenAuction(auctionId);
    if (!r.error) {
      setError(null);
      router.refresh();
    }
    return { error: r.error };
  }

  function confirm() {
    setError(null);
    startTransition(async () => {
      const r = await confirmAuction(auctionId, typed);
      if (r.error) setError(r.error);
      else {
        setDone({ players: r.playersWritten ?? 0, spells: r.spellsOpened ?? 0, released: r.playersReleased ?? 0 });
        router.refresh();
      }
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {confirmed || done ? (
        <p role="status" className="rounded-lg bg-bg-elev p-4 text-body text-fg shadow-e1">
          Confirmed — these are the {seasonName} squads.
          {done ? ` ${done.players} players updated, ${done.spells} squad spells opened${done.released !== null ? `, ${done.released} released` : ""}.` : ""}
        </p>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        {clubs.map((c) => {
          const squad = lots
            .filter((l) => l.teamId === c.teamId)
            .sort(
              (a, b) =>
                Number(b.kept) - Number(a.kept) ||
                POS.indexOf(a.position) - POS.indexOf(b.position) ||
                a.name.localeCompare(b.name),
            );
          return (
            <section key={c.teamId} className="rounded-xl bg-bg-elev p-4 shadow-e1">
              <h3 className="text-h3 font-medium text-fg">{c.name}</h3>
              <p className="mt-1 text-small tabular-nums text-fg-muted">
                {c.signed}/24 signed · {c.gk} GK · {formatCR(c.startTenths - c.spentTenths)} CR left
              </p>
              <ul className="mt-3 divide-y divide-border text-small">
                {squad.map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-2 py-1.5">
                    <span className="text-fg">
                      {l.name} <span className="text-fg-subtle">{l.position}</span>
                    </span>
                    <span className="tabular-nums text-fg-muted">
                      {l.kept ? "kept" : l.priceTenths !== null ? `${formatCR(l.priceTenths)} CR` : ""}
                    </span>
                  </li>
                ))}
                {squad.length === 0 ? <li className="py-1.5 text-fg-subtle">No players.</li> : null}
              </ul>
            </section>
          );
        })}
      </div>

      {!confirmed && !done ? (
        <div className="flex flex-col gap-4 rounded-xl bg-bg-elev p-4 shadow-e1">
          {warnings.length > 0 ? (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-body font-medium text-fg">Check before confirming</legend>
              {warnings.map((w) => (
                <label key={w.key} className="flex items-start gap-2 text-body text-fg-muted">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={!!ticked[w.key]}
                    disabled={pending}
                    onChange={(e) => setTicked((t) => ({ ...t, [w.key]: e.target.checked }))}
                  />
                  <span>{w.text} I have checked this.</span>
                </label>
              ))}
            </fieldset>
          ) : (
            <p className="text-body text-fg-muted">Every club has 24 players and at least 2 goalkeepers.</p>
          )}

          {releases.length > 0 ? (
            <div className="flex flex-col gap-2">
              <p className="text-body font-medium text-fg">
                Confirm will release {releases.length} player{releases.length === 1 ? "" : "s"} from participating clubs:
              </p>
              {clubs
                .filter((c) => releases.some((r) => r.teamId === c.teamId))
                .map((c) => (
                  <p key={c.teamId} className="text-small text-fg-muted">
                    <span className="font-medium text-fg">{c.name}:</span>{" "}
                    {releases
                      .filter((r) => r.teamId === c.teamId)
                      .map((r) => (r.retired ? `${r.name} (retired)` : r.name))
                      .join(", ")}
                  </p>
                ))}
              {releases.some((r) => r.retired) ? (
                <p className="text-small text-fg-subtle">Retired players are listed too; they are released like the rest.</p>
              ) : null}
            </div>
          ) : (
            <p className="text-body text-fg-muted">Confirm will not release anyone.</p>
          )}

          <p className="text-body text-fg-muted">
            Confirming puts each bought or kept player on their {seasonName} squad. Players at the
            participating clubs who were not bought or kept are released and become free agents.
            Clubs not in the auction are not touched.
          </p>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="confirm-phrase">
              Type <span className="font-mono text-fg">{phrase}</span> to confirm
            </Label>
            <Input
              id="confirm-phrase"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              disabled={pending}
              autoComplete="off"
            />
          </div>

          {error ? (
            <p role="alert" className="text-body text-destructive">
              {error}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <ConfirmAction
              trigger={
                <Button variant="outline" disabled={pending}>
                  Back to auction
                </Button>
              }
              title="Reopen the auction?"
              body="It goes back to paused, so you can pick, re-queue or undo sales. Managers see it live again, and you will need to finish it before confirming squads."
              confirmLabel="Reopen auction"
              pendingLabel="Reopening…"
              destructive={false}
              onConfirm={back}
            />
            <Button onClick={confirm} disabled={!canConfirm}>
              {pending ? "Working…" : "Confirm squads"}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
