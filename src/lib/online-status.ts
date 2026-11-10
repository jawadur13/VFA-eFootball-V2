/**
 * Whether the browser thinks it is online — the store behind `OfflineNotice`.
 *
 * Shaped for `useSyncExternalStore`: a subscribe and a snapshot. Both take the
 * thing they read as an argument (defaulting to the real one) so the rules can
 * be tested in Node without a browser.
 *
 * `navigator.onLine === false` is reliable; `true` only means "has a network",
 * not "the server answers". That asymmetry is fine here: the notice only claims
 * offline when the browser is sure, and a server that is down is the error
 * page's job.
 */

export const OFFLINE_MESSAGE = "You're offline — showing the last loaded page.";

/** Brief feedback when Retry is pressed and the connection is still down. */
export const STILL_OFFLINE_MESSAGE = "Still offline";

/**
 * What Retry does. Offline, `router.refresh()` cannot fetch the RSC payload and
 * Next falls back to a full page navigation — which lands on the browser's own
 * offline error page and loses the page the notice promised to keep. So while
 * offline it only says so; the refresh happens by itself on reconnect.
 */
export function retryAction(online: boolean): "refresh" | "still-offline" {
  return online ? "refresh" : "still-offline";
}

/**
 * Whether an online/offline event should refresh the page: once, on the
 * offline → online transition seen while mounted, so what is on screen
 * catches up with whatever was missed.
 */
export function refreshOnReconnect(wasOffline: boolean, online: boolean): boolean {
  return wasOffline && online;
}

/** Online unless the browser says otherwise. */
export function onlineSnapshot(nav: { onLine?: boolean } | undefined): boolean {
  return nav?.onLine !== false;
}

export function subscribeOnline(
  notify: () => void,
  target: EventTarget = window,
): () => void {
  target.addEventListener("online", notify);
  target.addEventListener("offline", notify);
  return () => {
    target.removeEventListener("online", notify);
    target.removeEventListener("offline", notify);
  };
}
