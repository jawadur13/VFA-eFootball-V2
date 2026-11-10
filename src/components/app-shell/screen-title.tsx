"use client";

import { backTarget } from "./back-target";
import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";

/**
 * The title a page gives its screen, for the app bar (spec §4.3).
 *
 * A page renders `<ScreenTitle title="…" />` anywhere in its tree; the app bar
 * reads it. Pages that don't name themselves get `titleForPath`.
 *
 * The provider owns a tiny store rather than a piece of state: a page naming
 * itself is a write to something outside React's render (the app bar is a
 * sibling far up the tree), and `useSyncExternalStore` is how the bar reads it
 * without a setState in an effect.
 */

type Entry = { title: string; path: string; owner: symbol; backHref?: string };

type Store = {
  get: () => Entry | null;
  set: (entry: Entry | null) => void;
  subscribe: (listener: () => void) => () => void;
};

function createStore(): Store {
  let entry: Entry | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => entry,
    set: (next) => {
      entry = next;
      for (const listener of listeners) listener();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

const ScreenTitleContext = createContext<Store | null>(null);

export function ScreenTitleProvider({ children }: { children: React.ReactNode }) {
  const [store] = useState(createStore);
  return <ScreenTitleContext.Provider value={store}>{children}</ScreenTitleContext.Provider>;
}

/**
 * Names the current screen. Renders nothing. `backHref` is where the app bar's
 * Back climbs to when there is no VFA page behind this one, for a page whose
 * parent isn't its path's parent (a match from a closed season).
 */
export function ScreenTitle({ title, backHref }: { title: string; backHref?: string }) {
  const store = useContext(ScreenTitleContext);
  useEffect(() => {
    if (!store) return;
    const owner = Symbol("screen-title");
    store.set({ title, path: window.location.pathname, owner, backHref });
    return () => {
      // A newer page may already have named itself; only clear our own title.
      if (store.get()?.owner === owner) store.set(null);
    };
  }, [store, title, backHref]);
  return null;
}

const noop = () => () => {};
const none = () => null;

/**
 * The title the current page set, or null. Tied to the path it was set on, so
 * a title left over from the previous screen is never shown on the next.
 */
export function useScreenTitle(pathname: string): string | null {
  const store = useContext(ScreenTitleContext);
  const entry = useSyncExternalStore(store?.subscribe ?? noop, store?.get ?? none, none);
  return entry && entry.path === pathname ? entry.title : null;
}

/** The back link the current page named, or null. Same path rule as the title. */
export function useScreenBack(pathname: string): string | null {
  const store = useContext(ScreenTitleContext);
  const entry = useSyncExternalStore(store?.subscribe ?? noop, store?.get ?? none, none);
  return backTarget(entry, pathname, null);
}
