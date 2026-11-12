"use client";

import Link from "next/link";
import { History, X } from "lucide-react";
import { Tr, useTr } from "@/components/public/tr";
import { SEARCH_INPUT_ATTR } from "@/components/public/search-shortcut";
import { recentSearches, useRecentSearches } from "@/lib/use-recent-searches";

/**
 * The last few searches on this device, shown while the box is empty: each one
 * searches again, each can be removed, and "Clear all" empties the list.
 *
 * Nothing on the server or before hydrating (the list lives in localStorage),
 * and it renders below the page's hint, so appearing moves nothing above it.
 */
export function RecentSearches() {
  const list = useRecentSearches();
  const t = useTr();
  if (list.length === 0) return null;

  const focusBox = () =>
    document.querySelector<HTMLInputElement>(`input[${SEARCH_INPUT_ATTR}="page"]`)?.focus();

  return (
    <section aria-labelledby="recent-searches" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="recent-searches" className="flex items-center gap-2 text-subtitle font-display text-fg">
          <History className="size-5 text-fg-subtle" aria-hidden="true" />
          <Tr en="Recent searches" />
        </h2>
        <button
          type="button"
          onClick={() => {
            recentSearches.clear();
            // The list and its buttons are gone: the box is the next useful place.
            focusBox();
          }}
          className="inline-flex min-h-9 items-center rounded-md px-2 text-small text-accent-blue hover:underline focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11"
        >
          <Tr en="Clear all" />
        </button>
      </div>
      <ul className="flex flex-wrap gap-2">
        {list.map((query) => (
          <li
            key={query}
            className="flex min-w-0 max-w-full items-center rounded-full bg-bg-elev shadow-e1"
          >
            <Link
              href={`/search?q=${encodeURIComponent(query)}`}
              onClick={() => recentSearches.add(query)}
              className="flex min-h-9 min-w-0 items-center truncate rounded-l-full pr-1 pl-3.5 text-body text-fg hover:underline focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11"
            >
              <span className="truncate">{query}</span>
            </Link>
            <button
              type="button"
              aria-label={t("Remove “{q}” from recent searches", { q: query })}
              onClick={(event) => {
                // Focus moves to the next chip's remove button (or the one
                // before, or the box), never lost to the page.
                const row = event.currentTarget.closest("li");
                const next = (row?.nextElementSibling ?? row?.previousElementSibling)?.querySelector(
                  "button",
                );
                recentSearches.remove(query);
                if (next) requestAnimationFrame(() => next.focus());
                else focusBox();
              }}
              className="grid size-9 shrink-0 place-items-center rounded-r-full text-fg-subtle transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:size-11"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
