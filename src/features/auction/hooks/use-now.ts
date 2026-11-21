"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * The time now, ticking every `everyMs` (rounded down to it, so the value is
 * stable between ticks); null on the server and while hydrating, so a
 * countdown never makes the server and browser HTML differ.
 */
export function useNow(everyMs = 30_000): number | null {
  const subscribe = useCallback(
    (tick: () => void) => {
      const id = setInterval(tick, everyMs);
      return () => clearInterval(id);
    },
    [everyMs],
  );
  const snapshot = useCallback(() => Math.floor(Date.now() / everyMs) * everyMs, [everyMs]);
  return useSyncExternalStore(subscribe, snapshot, () => null);
}
