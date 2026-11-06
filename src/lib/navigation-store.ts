/**
 * Who is currently navigating.
 *
 * Two kinds of source feed the progress bar: a click on a link (which the bar
 * notices itself, and which ends when the URL changes) and a transition that a
 * control started with `useNavigate` (which ends when React finishes it). Both
 * are counted here so the bar is on while either is, and so in-page filtering
 * can dim its results without the page being told.
 *
 * A module-level store rather than context, because the bar sits in the root
 * layout and the controls deep inside pages: there is no shared parent worth
 * threading a provider through, and `useSyncExternalStore` is the supported way
 * to subscribe to something like this.
 */
export type NavigationSnapshot = {
  /** A link click is waiting for its URL to arrive. */
  link: boolean;
  /** How many control-started transitions are in flight. */
  transitions: number;
};

const IDLE: NavigationSnapshot = { link: false, transitions: 0 };

let snapshot: NavigationSnapshot = IDLE;
const listeners = new Set<() => void>();

function set(next: NavigationSnapshot) {
  if (next.link === snapshot.link && next.transitions === snapshot.transitions) return;
  snapshot = next;
  for (const listener of listeners) listener();
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const getSnapshot = (): NavigationSnapshot => snapshot;
export const getServerSnapshot = (): NavigationSnapshot => IDLE;

export const beginLink = () => set({ ...snapshot, link: true });
export const endLink = () => set({ ...snapshot, link: false });
export const beginTransition = () =>
  set({ ...snapshot, transitions: snapshot.transitions + 1 });
export const endTransition = () =>
  set({ ...snapshot, transitions: Math.max(0, snapshot.transitions - 1) });
export const resetNavigation = () => set(IDLE);

export const isBusy = (s: NavigationSnapshot) => s.link || s.transitions > 0;
