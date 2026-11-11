"use client";

import { SearchX, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/ui/surface";
import { useFilterParams } from "@/components/ui/filters";
import { noMatchesCopy, type NoMatchNoun } from "@/lib/no-matches";
import { useLang } from "@/lib/use-lang";
import type { Lang } from "@/lib/lang";
import { cn } from "@/lib/utils";

type Props = {
  /** What was typed. The message repeats it. */
  query: string;
  /** What the list holds; leave out for a search across mixed things. */
  noun?: NoMatchNoun;
  /** Other filters are on too: says so, because Clear leaves them on. */
  filtered?: boolean;
  /**
   * A one-line row instead of a surface, for a search inside a panel, a
   * dialog or a picker, where a big empty card would push everything around.
   */
  compact?: boolean;
  className?: string;
  /** A screen with its own language switch (the auction) passes it; otherwise the site's. */
  lang?: Lang;
};

/**
 * The one "no matches" message, on every search box (U2 m).
 *
 * Same words everywhere — "No players match “haland”. Try fewer letters or
 * check spelling." — in English or Bangla, and one way out: Clear search,
 * which empties the search and nothing else. Club, position and the other
 * filters stay as they were.
 *
 * `NoMatches` takes the clear as a callback, for lists filtered in the
 * browser. `SearchNoMatches` clears a URL param, for the lists the server
 * filters behind a `SearchInput`.
 *
 * `data-empty` matches `EmptyState`, so a check can tell "nothing matched"
 * from "the filter was ignored".
 */
export function NoMatches({
  query,
  noun,
  filtered,
  compact = false,
  className,
  onClear,
  pending = false,
  lang: forced,
}: Props & { onClear: () => void; pending?: boolean }) {
  const [siteLang] = useLang();
  const lang = forced ?? siteLang;
  const copy = noMatchesCopy({ noun, query, lang, filtered });
  const bn = lang === "bn" ? "bn" : undefined;

  const clear = (
    <Button
      type="button"
      variant="outline"
      size={compact ? "sm" : "default"}
      onClick={onClear}
      aria-busy={pending || undefined}
      className={compact ? "shrink-0" : "h-11 px-5"}
    >
      <X aria-hidden="true" />
      <span lang={bn}>{copy.clear}</span>
    </Button>
  );

  if (compact) {
    return (
      <div
        role="status"
        data-empty="true"
        data-no-matches="true"
        className={cn(
          "flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-md bg-bg-raised px-3 py-2",
          className,
        )}
      >
        <p lang={bn} className="min-w-0 flex-1 basis-48 text-body text-fg-muted wrap-anywhere">
          <span className="text-fg">{copy.title}</span> {copy.hint}
        </p>
        {clear}
      </div>
    );
  }

  return (
    <Surface
      role="status"
      data-empty="true"
      data-no-matches="true"
      pad="none"
      className={cn("flex flex-col items-center gap-3 px-4 py-8 text-center sm:px-8", className)}
    >
      <SearchX aria-hidden="true" className="size-8 text-fg-subtle" />
      <p lang={bn} className="max-w-prose font-display text-subtitle text-fg wrap-anywhere">
        {copy.title}
      </p>
      <p lang={bn} className="max-w-prose text-body text-fg-muted">
        {copy.hint}
      </p>
      <div className="mt-1">{clear}</div>
    </Surface>
  );
}

/**
 * Puts focus back in the search box once its results are back, so the next
 * thing typed goes where it should. The box is found by its param: the
 * NoMatches and the box sit in different parts of the page.
 */
export function focusSearch(param: string) {
  const boxes = document.querySelectorAll<HTMLInputElement>(
    `input[data-search-param="${CSS.escape(param)}"]`,
  );
  // A page with tabs can hold more than one; the visible one is the one in use.
  const box = [...boxes].find((el) => el.getClientRects().length > 0);
  box?.focus();
}

/** NoMatches for a server-filtered list: Clear deletes `param` from the URL. */
export function SearchNoMatches({ param = "q", ...props }: Props & { param?: string }) {
  const { setParams, pending } = useFilterParams();
  return (
    <NoMatches
      {...props}
      pending={pending}
      onClear={() => {
        focusSearch(param);
        setParams({ [param]: null });
      }}
    />
  );
}
