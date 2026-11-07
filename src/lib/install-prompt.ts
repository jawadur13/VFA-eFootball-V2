/**
 * Whether to ask somebody to install the app.
 *
 * Pure on purpose. The component reads the browser (standalone, pointer,
 * `localStorage`) and hands the answers here; this decides, so every rule is
 * reachable from a test instead of from a phone.
 *
 * The ✕ hides the card for the page it is on, and nothing more: the owner wants
 * it back on the next load or refresh until the app is installed. So there is
 * no snooze and no refusal count. Installing is the only thing that stops it.
 */

/**
 * How long somebody stays on a page before being asked. Long enough that a
 * bounce never sees it, short enough that a reader does.
 */
export const DWELL_MS = 5000;

export type InstallState = {
  /** They installed it: done, and never to be asked again. */
  installed: boolean;
  /** Already running as an installed app, so asking would be absurd. */
  standalone: boolean;
  /** A touch device narrow enough that a home-screen icon makes sense. */
  phone: boolean;
  /** Five seconds have passed on this page. */
  settled: boolean;
};

export function shouldAsk(state: InstallState): boolean {
  if (state.installed) return false;
  if (state.standalone) return false;
  if (!state.phone) return false;
  return state.settled;
}
