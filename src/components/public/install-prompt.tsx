"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { X, Share, Plus, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { shouldAsk, afterRefusal } from "@/lib/install-prompt";

/**
 * "Install the app" — the nudge, and the rules about when not to give it.
 *
 * The site can be added to a phone's home screen and run without browser
 * chrome. Nothing tells anybody that, and nobody goes looking, so this asks.
 *
 * **It says "app", not "PWA".** Nobody outside this file needs the word.
 *
 * The hard part of a prompt like this is not showing it. It is knowing when to
 * stay quiet — already installed, not a phone, not before a third page, and for
 * a day or two after a no. Those rules are in `lib/install-prompt.ts`, pure and
 * tested; this file only reads the browser and hands them the answers.
 *
 * One of them is worth stating here because it is a deliberate absence:
 * **ignoring the prompt is not refusing it**, so somebody who scrolls past will
 * see it again on the next page. Only the ✕ and "Not now" buy silence.
 *
 * Two platforms, two mechanisms. Chrome fires `beforeinstallprompt`, which can
 * be saved and replayed against a real button — one tap and it is installed.
 * **Safari fires nothing and has no API**, so iOS gets the instructions
 * instead: Share, then Add to Home Screen. Half a prompt is still better than a
 * feature nobody can find.
 *
 * Everything it remembers is in `localStorage` and is one device's business —
 * no account, no server, nothing that follows anybody around.
 */

/** Not in `lib.dom`: still a Chrome-only event at the time of writing. */
type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const SEEN_KEY = "vfa.install.views";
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

/**
 * What to show, in one value. Two booleans would have needed the platform set
 * from inside the effect, which is a lint error and a fair one — the platform
 * is not a second fact to keep in step, it is which prompt this is.
 */
type Mode = null | "ios" | "chrome";

export function InstallPrompt() {
  const [mode, setMode] = useState<Mode>(null);
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);

  const dismiss = useCallback(
    () => {
      setMode(null);
      const next = afterRefusal(Number(read(REFUSED_KEY) ?? "0"), Date.now());
      write(REFUSED_KEY, String(next.refusals));
      write(SNOOZE_KEY, String(next.snoozedAt));
    },
    [],
  );

  useEffect(() => {
    // Installed already — on Android the window is standalone; on iOS the flag
    // is on `navigator`, and has been since long before the media query worked.
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      ("standalone" in window.navigator &&
        (window.navigator as Navigator & { standalone?: boolean }).standalone === true);
    // A phone, by pointer rather than by user agent: a coarse pointer on a
    // narrow screen is the thing that matters, and it does not need a list of
    // device names that goes stale.
    const phone =
      window.matchMedia("(pointer: coarse)").matches && window.innerWidth < 900;

    // Counted before the decision, so the third page is the third page whether
    // or not the first two were allowed to ask.
    const views = Number(read(SEEN_KEY) ?? "0") + 1;
    write(SEEN_KEY, String(views));

    if (
      !shouldAsk({
        installed: read(DONE_KEY) === "1",
        standalone,
        phone,
        views,
        snoozedAt: Number(read(SNOOZE_KEY) ?? "0"),
        refusals: Number(read(REFUSED_KEY) ?? "0"),
        now: Date.now(),
      })
    )
      return;

    if (/iphone|ipad|ipod/i.test(window.navigator.userAgent)) {
      // Safari has no event to wait for, so the instructions go up on a timer.
      const timer = setTimeout(() => setMode("ios"), 2500);
      return () => clearTimeout(timer);
    }

    /*
      Chrome fires this instead of showing its own bar, and the event is the
      only way to trigger the real install dialog later. `preventDefault` keeps
      Chrome's own mini-infobar out of the way so there is one ask, not two.
    */
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallEvent);
      setMode("chrome");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  useEffect(() => {
    // Installed from anywhere — Chrome's own menu, say. Stop asking for good.
    const onInstalled = () => {
      setMode(null);
      write(DONE_KEY, "1");
    };
    window.addEventListener("appinstalled", onInstalled);
    return () => window.removeEventListener("appinstalled", onInstalled);
  }, []);

  const install = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    const { outcome } = await installEvent.userChoice;
    setMode(null);
    // "Not now" in the browser's own dialog is a refusal like any other.
    if (outcome === "dismissed") dismiss();
    else write(DONE_KEY, "1");
  };

  if (!mode) return null;
  const isIOS = mode === "ios";

  return (
    <div
      role="dialog"
      aria-label="Install the VFA app"
      /*
        Above the content, below nothing. `pb-safe` keeps it clear of the home
        indicator; `bottom-0` rather than a float, because a card that hovers
        over a list is a card that covers the row somebody was reading.
      */
      className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-bg-elev/95 px-4 pt-4 pb-safe shadow-e3 backdrop-blur md:hidden"
      style={{ ["--pb-safe-min" as string]: "1rem" }}
    >
      <div className="mx-auto flex max-w-md items-start gap-3">
        <Image
          src="/icon-192.png"
          alt=""
          width={44}
          height={44}
          className="mt-0.5 shrink-0 rounded-xl"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div>
            <p className="text-body font-medium text-fg">Install the VFA app</p>
            <p className="text-small text-fg-muted">
              {isIOS
                ? "Add it to your home screen — it opens without the browser bar."
                : "Full screen, off your home screen, no browser bar."}
            </p>
          </div>

          {isIOS ? (
            /*
              No button can do this on iOS. Safari's Share sheet is the only
              route, so the prompt names the two taps rather than pretending.
            */
            <p className="flex flex-wrap items-center gap-1 text-small text-fg-body">
              Tap
              <Share className="size-4 text-accent-blue" aria-hidden />
              <span className="font-medium">Share</span>
              then
              <Plus className="size-4 text-accent-blue" aria-hidden />
              <span className="font-medium">Add to Home Screen</span>
            </p>
          ) : (
            <div className="flex gap-2">
              <Button size="sm" onClick={install}>
                <Download className="size-4" aria-hidden />
                Install
              </Button>
              <Button size="sm" variant="ghost" onClick={dismiss}>
                Not now
              </Button>
            </div>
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
