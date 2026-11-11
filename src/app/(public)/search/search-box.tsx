"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Search, Shield, User, UserRound, X } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { Tr, useTr } from "@/components/public/tr";
import { SEARCH_INPUT_ATTR } from "@/components/public/search-shortcut";
import { sentSearch, syncSearch, type SearchSync } from "@/components/ui/filters.logic";
import { bnDigits } from "@/lib/labels-i18n";
import {
  arrowMove,
  cleanQuery,
  suggest,
  SUGGEST_LIMIT,
  type SuggestEntry,
  type SuggestKind,
} from "@/lib/site-search";
import { useLang } from "@/lib/use-lang";
import { useNavigate } from "@/lib/use-navigate";
import { recentSearches } from "@/lib/use-recent-searches";
import { cn } from "@/lib/utils";
import { useSuggestIndex } from "./suggest-index";

const LIST_ID = "search-suggestions";
const optionId = (index: number) => `search-suggestion-${index}`;

const KIND: Record<SuggestKind, { label: string; Icon: typeof Shield }> = {
  club: { label: "Club", Icon: Shield },
  player: { label: "Player", Icon: User },
  manager: { label: "Manager", Icon: UserRound },
};

/** Suggestions follow the typing after this pause; the results after `PUSH_MS`. */
const SUGGEST_MS = 150;
const PUSH_MS = 300;

/**
 * The /search box: a combobox (WAI-ARIA list autocomplete).
 *
 * - Typing shows up to eight names from the suggestion index (clubs, players,
 *   managers), matched in the browser with the site's rules, and — a moment
 *   later — refreshes the results under it, as the old box did.
 * - ↑/↓ move through the suggestions (`aria-activedescendant`; focus stays in
 *   the box), Enter opens the one chosen, Enter with none chosen searches,
 *   Escape closes the list and, pressed again, clears the box.
 * - Searching or choosing a suggestion remembers the search on this device.
 *
 * A real form with `name="q"`, so it still searches without JavaScript.
 */
export function SearchBox() {
  const index = useSuggestIndex();
  const t = useTr();
  const [lang] = useLang();
  const params = useSearchParams();
  const urlValue = params.get("q") ?? "";
  const { navigate, pending } = useNavigate();

  const [value, setValue] = React.useState(urlValue);
  const [seen, setSeen] = React.useState<SearchSync>({ url: urlValue, pending: [] });
  /** What the suggestions are for: `value`, a beat behind. */
  const [term, setTerm] = React.useState(urlValue);
  const [open, setOpen] = React.useState(false);
  /** The highlighted option, valid only for the suggestions of `term`. */
  const [active, setActive] = React.useState<{ term: string; index: number }>({
    term: "",
    index: -1,
  });
  // Arriving with nothing searched yet: the cursor goes straight into the box.
  const [focusOnMount] = React.useState(urlValue === "");
  const input = React.useRef<HTMLInputElement>(null);
  const pushTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const termTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  /*
    Follow the URL when something else moves it (Back, a recent search) but
    not when it is this box's own search landing — the same rule, and the same
    adjust-during-render pattern, as the list pages' SearchInput.
  */
  const sync = syncSearch(seen, urlValue, value);
  if (sync) {
    setSeen(sync.seen);
    if (sync.value !== value) {
      setValue(sync.value);
      setTerm(sync.value);
      setOpen(false);
    }
  }

  const suggestions = React.useMemo(() => suggest(index, term, SUGGEST_LIMIT), [index, term]);
  const activeIndex = active.term === term ? active.index : -1;
  const showList = open && suggestions.length > 0;

  const stopTimers = () => {
    if (pushTimer.current) clearTimeout(pushTimer.current);
    if (termTimer.current) clearTimeout(termTimer.current);
    pushTimer.current = null;
    termTimer.current = null;
  };

  React.useEffect(() => {
    if (focusOnMount) input.current?.focus({ preventScroll: true });
    // Only to cancel a pending search if the box unmounts mid-type.
    return () => {
      if (pushTimer.current) clearTimeout(pushTimer.current);
      if (termTimer.current) clearTimeout(termTimer.current);
    };
  }, [focusOnMount]);

  // Keep the highlighted option in view in a list that scrolls.
  React.useEffect(() => {
    if (showList && activeIndex >= 0) {
      document.getElementById(optionId(activeIndex))?.scrollIntoView({ block: "nearest" });
    }
  }, [showList, activeIndex]);

  /** Show the results for `q` (replacing this history entry, as typing should). */
  const showResults = (q: string) => {
    const sent = cleanQuery(q);
    setSeen((cur) => sentSearch(cur, sent));
    const next = new URLSearchParams(params.toString());
    if (sent) next.set("q", sent);
    else next.delete("q");
    const query = next.toString();
    navigate(query ? `/search?${query}` : "/search", { replace: true, scroll: false });
  };

  const choose = (entry: SuggestEntry) => {
    stopTimers();
    setOpen(false);
    recentSearches.add(entry.n);
    navigate(entry.h);
  };

  const clear = () => {
    stopTimers();
    setValue("");
    setTerm("");
    setOpen(false);
    showResults("");
    input.current?.focus();
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp": {
        // Catches the suggestions up with the box first (`arrowMove`), so an
        // arrow pressed inside the debounce never picks a stale option.
        const move = arrowMove({
          index,
          value,
          term,
          open: showList,
          active: activeIndex,
          down: event.key === "ArrowDown",
        });
        if (!move) return;
        event.preventDefault();
        if (move.term !== term) {
          if (termTimer.current) clearTimeout(termTimer.current);
          termTimer.current = null;
          setTerm(move.term);
        }
        setOpen(true);
        setActive({ term: move.term, index: move.active });
        return;
      }
      case "Enter":
        if (showList && activeIndex >= 0) {
          event.preventDefault();
          choose(suggestions[activeIndex]);
        }
        // Otherwise the form submits: a search for what was typed.
        return;
      case "Escape":
        if (showList) {
          event.preventDefault();
          setOpen(false);
        } else if (value) {
          event.preventDefault();
          clear();
        }
        return;
      case "Tab":
        setOpen(false);
        return;
    }
  };

  const count = suggestions.length;
  const announce = showList
    ? t(count === 1 ? "1 suggestion" : "{n} suggestions", {
        n: lang === "bn" ? bnDigits(String(count)) : String(count),
      })
    : "";

  return (
    <form
      action="/search"
      role="search"
      aria-label={t("Search the site")}
      className="relative w-full max-w-2xl"
      onSubmit={(event) => {
        event.preventDefault();
        stopTimers();
        setTerm(value);
        setOpen(false);
        recentSearches.add(value);
        showResults(value);
        // On a phone, put the keyboard away so the results can be seen.
        if (window.matchMedia("(pointer: coarse)").matches) input.current?.blur();
      }}
    >
      {pending ? (
        <Spinner className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2" />
      ) : (
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-fg-subtle"
          aria-hidden="true"
        />
      )}
      <input
        ref={input}
        type="search"
        name="q"
        role="combobox"
        aria-label={t("Search the site")}
        aria-autocomplete="list"
        aria-expanded={showList}
        aria-controls={LIST_ID}
        aria-activedescendant={showList && activeIndex >= 0 ? optionId(activeIndex) : undefined}
        aria-keyshortcuts="/ Control+K Meta+K"
        {...{ [SEARCH_INPUT_ATTR]: "page" }}
        // The shared no-matches Clear finds the box by this and puts focus back.
        data-search-param="q"
        placeholder={t("Clubs, players, managers, news")}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint="search"
        value={value}
        onChange={(event) => {
          const next = event.target.value;
          setValue(next);
          setOpen(true);
          if (termTimer.current) clearTimeout(termTimer.current);
          termTimer.current = setTimeout(() => {
            termTimer.current = null;
            setTerm(next);
          }, SUGGEST_MS);
          if (pushTimer.current) clearTimeout(pushTimer.current);
          pushTimer.current = setTimeout(() => {
            pushTimer.current = null;
            showResults(next);
          }, PUSH_MS);
        }}
        onKeyDown={onKeyDown}
        // Back in the box with a search in it: show its suggestions again.
        onFocus={() => {
          if (value.length >= 2) setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        className={cn(
          "h-11 w-full min-w-0 rounded-lg border border-input bg-bg-elev pr-11 pl-10 text-base text-fg shadow-e1 transition-colors",
          "placeholder:text-fg-subtle focus-visible:border-ring focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          "[&::-webkit-search-cancel-button]:appearance-none",
        )}
      />
      {value ? (
        <button
          type="button"
          aria-label={t("Clear search")}
          onClick={clear}
          className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-lg text-fg-subtle transition-colors hover:text-fg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      ) : null}

      {/* Always in the page, hidden when closed, so `aria-controls` points somewhere. */}
      <ul
        id={LIST_ID}
        role="listbox"
        aria-label={t("Suggestions")}
        hidden={!showList}
        // Pressing anywhere in the list, its scrollbar included, must not take
        // focus from the box: the blur would close the list mid-drag.
        onMouseDown={(event) => event.preventDefault()}
        className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-[min(24rem,55dvh)] overflow-y-auto overscroll-contain rounded-xl border border-border bg-bg-raised p-1 shadow-e3"
      >
        {showList
          ? suggestions.map((entry, i) => {
              const { label, Icon } = KIND[entry.k];
              return (
                <li
                  key={`${entry.k}-${entry.h}`}
                  id={optionId(i)}
                  role="option"
                  aria-selected={i === activeIndex}
                  // Keep focus in the box: a click picks, it does not blur.
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseMove={() => {
                    if (i !== activeIndex) setActive({ term, index: i });
                  }}
                  onClick={() => choose(entry)}
                  className={cn(
                    "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-1.5",
                    "aria-selected:bg-bg-hover aria-selected:outline-2 aria-selected:-outline-offset-2 aria-selected:outline-ring",
                  )}
                >
                  <Icon className="size-4 shrink-0 text-fg-subtle" aria-hidden="true" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-body text-fg">{entry.n}</span>
                    {entry.d ? (
                      <span className="truncate text-small text-fg-subtle">{entry.d}</span>
                    ) : null}
                  </span>
                  <span className="shrink-0 text-small text-fg-muted">
                    <Tr en={label} />
                  </span>
                </li>
              );
            })
          : null}
      </ul>
      <p role="status" className="sr-only">
        {announce}
      </p>
    </form>
  );
}
