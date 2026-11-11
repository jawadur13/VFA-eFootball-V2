"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Search, UserPlus, TriangleAlert } from "lucide-react";
import { searchPlayers, type SearchResult } from "@/app/admin/players/search-actions";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { NoMatches } from "@/components/ui/no-matches";

/**
 * Find a player, and only then offer to create one.
 *
 * The order is the whole design. A blank "add player" form asks whoever is
 * drafting to remember which of four hundred names already has a profile, and
 * nobody can — which is how one footballer becomes two rows with half a career
 * each. So the search comes first, every result carries enough to recognise a
 * person, and **create is the last row of the results** rather than a button
 * of its own.
 */

/** Close enough that creating a second one is probably a mistake. */
const NEAR = 0.4;

export function PlayerPicker({
  onPick,
  onCreate,
  placeholder = "Search the pool…",
  autoFocus = false,
  disabledIds,
  id,
}: {
  onPick: (player: SearchResult) => void;
  /** Called with a typed name when nothing in the pool is the right person. */
  onCreate?: (name: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  /** Already in this squad — shown, but not offered again. */
  disabledIds?: ReadonlySet<string>;
  /** Put on the input so an outside `<Label htmlFor>` can name it. */
  id?: string;
}) {
  const [term, setTerm] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const [answer, setResults] = useState<{ term: string; rows: SearchResult[] }>({
    term: "",
    rows: [],
  });
  const [confirming, setConfirming] = useState<SearchResult | null>(null);
  const [pending, startTransition] = useTransition();
  const latest = useRef(0);

  const typed = term.trim();

  useEffect(() => {
    if (typed.length < 2) return;

    // The search runs while you type, so an older reply must never overwrite a
    // newer one — the ticket is compared, not the order they came back in.
    const ticket = ++latest.current;
    const timer = setTimeout(() => {
      startTransition(async () => {
        const found = await searchPlayers(typed);
        if (ticket === latest.current) setResults({ term: typed, rows: found });
      });
    }, 200);

    return () => clearTimeout(timer);
  }, [typed]);

  /*
    Derived, not cleared in the effect. Setting state synchronously inside an
    effect cascades renders — so the last reply is kept with the term it was
    for, and anything staler than what is typed simply does not count.
  */
  const results = typed.length < 2 || answer.term !== typed ? [] : answer.rows;
  const closest = results[0];
  const exactAlready = results.some(
    (player) => player.name.toLowerCase() === typed.toLowerCase(),
  );

  function create() {
    if (!onCreate || !typed) return;
    // One question stands between a near match and a second profile.
    if (closest && closest.score >= NEAR && !exactAlready) {
      setConfirming(closest);
      return;
    }
    onCreate(typed);
    setTerm("");
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-subtle"
          aria-hidden="true"
        />
        <Input
          ref={inputRef}
          value={term}
          autoFocus={autoFocus}
          onChange={(event) => {
            setTerm(event.target.value);
            setConfirming(null);
          }}
          placeholder={placeholder}
          id={id}
          className="pl-9"
          aria-label={id ? undefined : "Search for a player"}
        />
      </div>

      {confirming ? (
        <div className="flex flex-col gap-2 rounded-lg border border-warning/40 bg-bg-raised p-3">
          <span className="flex items-start gap-2 text-body text-fg">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            <span>
              <strong>{confirming.name}</strong> already exists — {confirming.description}
              . Is <strong>{typed}</strong> a different person?
            </span>
          </span>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                onPick(confirming);
                setConfirming(null);
                setTerm("");
              }}
            >
              No — use {confirming.name}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                onCreate?.(typed);
                setConfirming(null);
                setTerm("");
              }}
            >
              Yes, create {typed}
            </Button>
          </div>
        </div>
      ) : null}

      {typed.length >= 2 && !confirming ? (
        <div className="flex flex-col overflow-hidden rounded-lg bg-bg-raised">
          {results.length === 0 && !pending ? (
            <NoMatches
              query={typed}
              noun="players"
              compact
              className="rounded-none bg-transparent"
              onClear={() => {
                setTerm("");
                inputRef.current?.focus();
              }}
            />
          ) : null}

          {results.map((player) => {
            const already = disabledIds?.has(player.id) ?? false;
            return (
              <button
                key={player.id}
                type="button"
                disabled={already}
                onClick={() => {
                  onPick(player);
                  setTerm("");
                }}
                className="flex flex-col items-start gap-0.5 px-3 py-2 text-left transition-colors hover:bg-bg-hover disabled:opacity-50"
              >
                <span className="text-body text-fg">
                  {player.name}
                  {player.disambiguator ? (
                    <span className="ml-2 text-small text-fg-subtle">
                      {player.disambiguator}
                    </span>
                  ) : null}
                  {already ? (
                    <span className="ml-2 text-small text-fg-subtle">already in</span>
                  ) : null}
                </span>
                <span className="text-small text-fg-subtle">
                  {player.position} · {player.description}
                </span>
              </button>
            );
          })}

          {onCreate ? (
            <button
              type="button"
              onClick={create}
              className="flex items-center gap-2 border-t border-border px-3 py-2 text-left text-body text-fg-body transition-colors hover:bg-bg-hover"
            >
              <UserPlus className="size-4 shrink-0 text-fg-subtle" aria-hidden />
              Create a new player called &ldquo;{typed}&rdquo;
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
