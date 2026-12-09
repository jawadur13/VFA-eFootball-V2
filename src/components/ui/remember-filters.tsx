"use client";

import { Suspense, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { Tr } from "@/components/public/tr";
import { RESTORING_ATTR, filterStep, pickFilters } from "@/lib/filter-memory";
import { filterMemory } from "@/lib/use-filter-memory";
import { cn } from "@/lib/utils";

/**
 * Remembers a list's chips and selects (never its search text) on this
 * device, and puts them back when the visitor returns to the bare page — with
 * a "Filters restored · Reset" note. Rules in `lib/filter-memory.ts`.
 *
 * Put it at the top of the results, inside the element marked
 * `data-filter-results`: while a restore is on its way that element is hidden
 * (`RestoringScript`, in the root layout's head, marks it before the first
 * paint on a full load — its path table is `memoryIdForPath`, so `id` must be
 * that path's id — and this
 * component before paint on a client navigation), so the unfiltered list never
 * flashes and swapping it for the filtered one shifts nothing on screen. The
 * note arrives with the filtered list, inside the same hidden block.
 */
/** Reads the URL, so on a prerendered page it waits for the browser (docs/18, "CPU first"). */
export function RememberFilters(props: Parameters<typeof LiveRememberFilters>[0]) {
  return (
    <Suspense fallback={null}>
      <LiveRememberFilters {...props} />
    </Suspense>
  );
}

function LiveRememberFilters({
  id,
  keys,
  className,
}: {
  /** One per list: "players", "news", "stats:<season>". */
  id: string;
  /** The params worth remembering, in order. `q` is never kept. */
  keys: string[];
  className?: string;
}) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const search = params.toString();
  const keyList = keys.join(",");
  const first = useRef(true);
  const restored = useSyncExternalStore(
    filterMemory.subscribe,
    () => filterMemory.restored(id),
    () => null,
  );

  // Before paint: decide, then either restore (keeping the list hidden) or save.
  useLayoutEffect(() => {
    const list = keyList.split(",");
    const action = filterStep({ search, saved: filterMemory.read(id), keys: list, first: first.current });
    first.current = false;
    const html = document.documentElement;
    if (action.type === "restore") {
      html.setAttribute(RESTORING_ATTR, "");
      filterMemory.markRestored(id, pickFilters(action.query, list));
      router.replace(`${pathname}?${action.query}`, { scroll: false });
      return;
    }
    html.removeAttribute(RESTORING_ATTR);
    // The note is for the restored filters only: gone once they change (or on a link with its own).
    if (action.type === "keep" || action.query !== filterMemory.restored(id)) filterMemory.clearRestored(id);
    if (action.type === "save") filterMemory.save(id, action.query);
  }, [search, id, keyList, pathname, router]);

  // Leaving the page ends the note, so it never greets a later visit by a link.
  // Leaving also re-arms the restore: Next keeps a visited route's tree alive
  // (hidden) and shows it again on the way back, refs and all, re-running only
  // its effects — so "first" has to be set again here, not just at mount.
  useLayoutEffect(
    () => () => {
      first.current = true;
      filterMemory.clearRestored(id);
    },
    [id],
  );

  if (restored === null || pickFilters(search, keys) !== restored) return null;

  const reset = () => {
    filterMemory.clear(id);
    const next = new URLSearchParams(search);
    for (const key of keys) next.delete(key);
    next.delete("page");
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  return (
    <p role="status" className={cn("flex flex-wrap items-center gap-x-2 text-small text-fg-muted", className)}>
      <Tr en="Filters restored" />
      <span aria-hidden>·</span>
      <button
        type="button"
        onClick={reset}
        className="inline-flex min-h-8 items-center gap-1 rounded-md font-medium text-accent-blue hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:min-h-11"
      >
        <RotateCcw className="size-3.5" aria-hidden />
        <Tr en="Reset" />
      </button>
    </p>
  );
}
