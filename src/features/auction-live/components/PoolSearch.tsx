"use client";
import { useId, type Ref } from "react";
import { Search } from "lucide-react";
import { digits, fill, L, type Lang } from "../lib/i18n";

/**
 * The pool's search box and its count ("3 of 489"). Full width on a phone, a
 * comfortable column from sm. The count is a polite live region, so a screen
 * reader hears how many are left after typing pauses.
 */
export function PoolSearch({ value, onChange, shown, total, lang, inputRef }: {
  value: string; onChange: (q: string) => void; shown: number; total: number; lang: Lang; inputRef?: Ref<HTMLInputElement>;
}) {
  const t = L[lang];
  const id = useId();
  const filtered = shown !== total;
  return (
    <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
      <label htmlFor={id} className="sr-only">{t.search}</label>
      <div className="relative w-full sm:max-w-sm">
        <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" />
        <input
          ref={inputRef} id={id} type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={t.search}
          autoComplete="off" spellCheck={false} enterKeyHint="search" aria-describedby={`${id}-count`}
          className="min-h-11 w-full rounded-md border border-border bg-bg-elev pl-9 pr-3 text-body text-fg placeholder:text-fg-subtle"
        />
      </div>
      <p id={`${id}-count`} role="status" aria-live="polite" className="text-small text-fg-muted tabular-nums">
        {filtered
          ? fill(t.searchCount, { shown: digits(String(shown), lang), total: digits(String(total), lang) })
          : `${digits(String(total), lang)} ${t.players}`}
      </p>
    </div>
  );
}

/** Nothing matched the typed search: say so in the visitor's words and offer to start again. */
export function NoPoolMatch({ query, onClear, lang }: { query: string; onClear: () => void; lang: Lang }) {
  const t = L[lang];
  return (
    <div className="flex flex-col items-start gap-3 rounded-xl bg-bg-elev p-4 shadow-e1">
      <p className="min-w-0 break-words text-body text-fg-muted">{fill(t.noMatchFor, { q: query.trim() })}</p>
      <button type="button" onClick={onClear} className="min-h-11 rounded-md border border-border px-4 text-small text-fg">
        {t.clear}
      </button>
    </div>
  );
}
