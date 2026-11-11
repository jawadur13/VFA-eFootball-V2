"use client";

import { useId } from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { focusSearch, NoMatches } from "@/components/ui/no-matches";
import { bnDigits, tr } from "@/lib/labels-i18n";
import { useLang } from "@/lib/use-lang";

/** The param name NoMatches' Clear uses to find this box and focus it. */
export const POOL_SEARCH = "pool";

/**
 * The setup pool's search box (U2 d), with its count ("3 of 489").
 *
 * One query for the whole setup: what you type on the Pool tab is still
 * there on Order, Categories and Kept, so finding a player once is enough to
 * remove, group or keep them. Full width on a phone, a fixed column from `sm`.
 */
export function PoolSearchBox({
  query,
  onQuery,
  shown,
  total,
}: {
  query: string;
  onQuery: (next: string) => void;
  shown: number;
  total: number;
}) {
  const id = useId();
  const [lang] = useLang();
  const bn = lang === "bn";
  const num = (n: number) => (bn ? bnDigits(String(n)) : String(n));
  const label = tr("Search the pool", lang);

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <Label htmlFor={id} className="sr-only" lang={bn ? "bn" : undefined}>
        {label}
      </Label>
      <div className="relative w-full sm:w-72">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-subtle"
          aria-hidden="true"
        />
        <Input
          id={id}
          type="search"
          data-search-param={POOL_SEARCH}
          autoComplete="off"
          placeholder={label}
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          className="pr-9 pl-9 pointer-coarse:pr-11 [&::-webkit-search-cancel-button]:hidden"
        />
        {query ? (
          <button
            type="button"
            aria-label={tr("Clear search", lang)}
            onClick={() => {
              onQuery("");
              document.getElementById(id)?.focus();
            }}
            className="absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-md text-fg-subtle transition-colors hover:text-fg pointer-coarse:w-11"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <p
        aria-live="polite"
        className="tnum text-small text-fg-muted"
        lang={bn ? "bn" : undefined}
      >
        {tr("{shown} of {total}", lang, { shown: num(shown), total: num(total) })}
      </p>
    </div>
  );
}

/** The setup's one pool search, shared by every tab that lists the pool. */
export type PoolQuery = { query: string; setQuery: (next: string) => void };

/** NoMatches for the pool: Clear empties the shared search and refocuses it. */
export function PoolNoMatches({
  pool,
  filtered,
  compact,
}: {
  pool: PoolQuery;
  filtered?: boolean;
  compact?: boolean;
}) {
  return (
    <NoMatches
      query={pool.query}
      noun="players"
      filtered={filtered}
      compact={compact}
      onClear={() => {
        focusSearch(POOL_SEARCH);
        pool.setQuery("");
      }}
    />
  );
}

