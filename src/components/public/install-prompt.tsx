"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { X, Share, Plus, Download, MoreVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { shouldAsk, afterRefusal, DWELL_MS } from "@/lib/install-prompt";

/**
 * "Install the app" — the nudge, and the rules about when not to give it.
 *
 * The site can be added to a phone's home screen and run without browser
 * chrome. Nothing tells anybody that, and nobody goes looking, so this asks.
 *
 * **It says "app", not "PWA".** Nobody outside these files needs the word.
 *
 * The hard part is knowing when to stay quiet — already installed, not a phone,
 * not before five seconds on the page, and for half an hour to three after a
 * no. Those rules live in `lib/install-prompt.ts`, pure and tested; this file
 * reads the browser and hands them the answers.
 *
 * **Only the ✕ counts as a no**, and it is the only way to give one — which is
 * why there is no "Not now" button beside Install. Scrolling past, navigating
 * away, cancelling the browser's own install dialog: none of those record a
 * refusal, so the next page asks again. One way to say yes, one to say no, and
 * everything else means "not answered".
 *
 * Three ways in, because the platforms do not agree:
 *
 *   · **Chrome** fires `beforeinstallprompt`, which can be saved and replayed
 *     against a real button. One tap and it is installed.
 *   · **Safari** fires nothing and has no API at all, so iOS is told the two
 *     taps: Share, then Add to Home Screen.
 *   · **Anything else**, including a Chrome that decided not to fire, gets the
 *     menu named instead. A prompt that appears and then cannot explain itself
 *     is worse than one that never appeared.
 *
 * Everything it remembers is in `localStorage` and is one device's business —
 * no account, no server, nothing that follows anybody around.
 */

/** Not in `lib.dom`: still a Chrome-only event at the time of writing. */
type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const SNOOZE_KEY = "vfa.install.snoozed";
const REFUSED_KEY = "vfa.install.refused";
/*
  Installing is not the same as declining, and used to be stored as though it
  were — a refusal count pushed to its maximum. Its own flag, because "done" and
  "asked too often" want different answers, and only one of them is permanent.
*/
const DONE_KEY = "vfa.install.done";

const read = (key: string) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    // Private mode, or storage switched off. Not a reason to break the page —
    // and the worst case is that the prompt asks again next time.
    return null;
  }
};
const write = (key: string, value: string) => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* see above */
  }
};

export function InstallPrompt() {
  const [visible, setVisible] = useState(false);
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);
  const [isIOS, setIsIOS] = useState(false);

  const dismiss = useCallback(() => {
    setVisible(false);
    const next = afterRefusal(Number(read(REFUSED_KEY) ?? "0"), Date.now());
    write(REFUSED_KEY, String(next.refusals));
    write(SNOOZE_KEY, String(next.snoozedAt));
  }, []);

  useEffect(() => {
    /*
      Chrome fires this early — usually before the five seconds are up — and it
      is the only way to open the real install dialog later, so it is captured
      whether or not the prompt will be shown. `preventDefault` keeps Chrome's
      own mini-infobar out of the way so there is one ask, not two.
    */
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    // Usually it has already fired: the root layout's inline script kept it.
    const early = () => {
      const kept = (window as Window & { __vfaInstall?: InstallEvent }).__vfaInstall;
      if (kept) setInstallEvent(kept);
    };
    early();
    window.addEventListener("vfa:installable", early);

    // Installed from anywhere — Chrome's own menu, say. Stop asking for good.
    const onInstalled = () => {
      setVisible(false);
      write(DONE_KEY, "1");
    };
    window.addEventListener("appinstalled", onInstalled);

    const timer = setTimeout(() => {
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        ("standalone" in window.navigator &&
          (window.navigator as Navigator & { standalone?: boolean }).standalone === true);

      // A phone by pointer rather than by user agent: a coarse pointer on a
      // narrow screen is the thing that matters, and it needs no list of device
      // names that goes stale. The user agent is asked only *which* phone,
      // below, because that is the one thing a pointer cannot say.
      const phone =
        window.matchMedia("(pointer: coarse)").matches && window.innerWidth < 900;

      if (
        !shouldAsk({
          installed: read(DONE_KEY) === "1",
          standalone,
          phone,
          settled: true,
          snoozedAt: Number(read(SNOOZE_KEY) ?? "0"),
          refusals: Number(read(REFUSED_KEY) ?? "0"),
          now: Date.now(),
        })
      )
        return;

      setIsIOS(/iphone|ipad|ipod/i.test(window.navigator.userAgent));
      setVisible(true);
    }, DWELL_MS);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("vfa:installable", early);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const install = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    const { outcome } = await installEvent.userChoice;
    setVisible(false);
    // The event can be replayed only once; a used one must not be offered again.
    setInstallEvent(null);
    (window as Window & { __vfaInstall?: InstallEvent }).__vfaInstall = undefined;
    /*
      Cancelling Chrome's own dialog is not the ✕. It hides the card for this
      page and records nothing, so the next page asks again — the same as
      walking away from it.
    */
    if (outcome === "accepted") write(DONE_KEY, "1");
  };

  if (!visible) return null;

  return (
    /*
      A card near the top, floating over the content.

      `pt-safe` on the band rather than a margin on the card: installed, the page
      reaches under the status bar, and the gap has to be whatever that phone's
      notch needs rather than a number guessed here. `--pt-safe-min` keeps a
      sensible gap on a phone with no notch at all.

      `pointer-events-none` on the band and `auto` on the card, so the empty
      strip either side does not swallow taps meant for the page underneath.
    */
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-50 px-3 pt-safe md:hidden"
      style={{ ["--pt-safe-min" as string]: "0.75rem" }}
    >
      <div
        role="dialog"
        aria-label="Install the VFA app"
        className="pointer-events-auto mx-auto flex max-w-md items-start gap-3 rounded-2xl border border-border bg-bg-elev/95 p-3 shadow-e3 backdrop-blur"
      >
        <Image
          src="/icon-192.png"
          alt=""
          width={40}
          height={40}
          className="mt-0.5 shrink-0 rounded-xl"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div>
            <p className="text-body font-medium text-fg">Install the VFA app</p>
            <p className="text-small text-fg-muted">
              {installEvent
                ? "Full screen, off your home screen, no browser bar."
                : "Add it to your home screen — it opens without the browser bar."}
            </p>
          </div>

          {installEvent ? (
            /*
              Install and nothing beside it. A "Not now" would be a second way
              to refuse, and the ✕ above is already that one — two of them only
              makes it unclear which is remembered.
            */
            <Button size="sm" className="self-start" onClick={install}>
              <Download className="size-4" aria-hidden />
              Install
            </Button>
          ) : (
            /*
              No button can do this without the event. Safari's Share sheet and
              Chrome's menu are the only routes, so the prompt names the taps
              rather than pretending it can do it for them.
            */
            <p className="flex flex-wrap items-center gap-1 text-small text-fg-body">
              Tap
              {isIOS ? (
                <Share className="size-4 text-accent-blue" aria-hidden />
              ) : (
                <MoreVertical className="size-4 text-accent-blue" aria-hidden />
              )}
              <span className="font-medium">{isIOS ? "Share" : "Menu"}</span>
              then
              <Plus className="size-4 text-accent-blue" aria-hidden />
              <span className="font-medium">
                {isIOS ? "Add to Home Screen" : "Install app"}
              </span>
            </p>
          )}
        </div>

        <button
          type="button"
          aria-label="Dismiss"
          onClick={dismiss}
          className="-mt-1 -mr-1 shrink-0 rounded-md p-2 text-fg-subtle hover:bg-bg-hover hover:text-fg"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
