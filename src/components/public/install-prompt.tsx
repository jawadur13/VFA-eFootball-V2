"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { X, Share, Plus, Download, MoreVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { shouldAsk, DWELL_MS } from "@/lib/install-prompt";
import { appIcon } from "@/lib/app-icon";

/**
 * "Install the app" — the nudge, and the rules about when not to give it.
 *
 * The site can be added to a phone's home screen and run without browser
 * chrome. Nothing tells anybody that, and nobody goes looking, so this asks.
 *
 * **It says "app", not "PWA".** Nobody outside these files needs the word.
 *
 * It stays quiet when the app is already installed, on anything that is not a
 * phone, and for the first five seconds on a page. Those rules live in
 * `lib/install-prompt.ts`, pure and tested; this file reads the browser and
 * hands them the answers.
 *
 * **The ✕ hides it for this page only.** Nothing is remembered, so a refresh
 * or the next page asks again, until the app is installed.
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

/*
  Snooze keys from the old 30-minute / 1-hour / 3-hour ladder. Nothing reads
  them now; they are cleared so a phone that dismissed it under the old rules
  is not left holding stale state.
*/
const LEGACY_KEYS = ["vfa.install.snoozed", "vfa.install.refused"];
/*
  Installing is not the same as declining, and used to be stored as though it
  were — a refusal count pushed to its maximum. Its own flag, because "done" and
  "asked too often" want different answers, and only one of them is permanent.
*/
const DONE_KEY = "vfa.install.done";

/** The same three captures the manifest offers Chrome's install sheet. */
const SCREENSHOTS = [
  { src: "/install/home.webp", alt: "Home: the season at a glance" },
  { src: "/install/standings.webp", alt: "League standings" },
  { src: "/install/auction.webp", alt: "The player auction" },
] as const;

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

  // The ✕ hides it for this page only. It comes back on the next load.
  const dismiss = useCallback(() => setVisible(false), []);

  useEffect(() => {
    for (const key of LEGACY_KEYS) {
      try {
        window.localStorage.removeItem(key);
      } catch {
        /* storage off: nothing to clear */
      }
    }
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
      // The app shell (installed, or `?shell=app` while testing) never asks.
      const standalone =
        document.documentElement.dataset.shell === "app" ||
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
      An app-store card, floating at the bottom where the thumb is.

      Website only: `app:hidden` is the belt to the shell check's braces above,
      so the installed app can never show it even if the timer races the shell.

      `pb-safe` on the band rather than a margin on the card, so the gap is
      whatever the home indicator needs; `--pb-safe-min` keeps a sensible gap on
      a phone without one.

      `pointer-events-none` on the band and `auto` on the card, so the empty
      strip either side does not swallow taps meant for the page underneath.
    */
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-3 pb-safe md:hidden app:hidden"
      style={{ ["--pb-safe-min" as string]: "0.75rem" }}
    >
      {/* Non-modal: a labelled region, not a dialog — focus is never trapped. */}
      <section
        aria-labelledby="install-card-title"
        aria-describedby="install-card-desc"
        className="pointer-events-auto mx-auto flex max-w-md flex-col gap-3 rounded-2xl border border-border bg-bg-elev/95 p-4 shadow-e3 backdrop-blur"
      >
        <div className="flex items-start gap-3">
          {/* 22% approximates the app-icon squircle; deliberately outside the radius roles. */}
          <Image
            src={appIcon("icon-192.png")}
            alt=""
            width={64}
            height={64}
            className="size-16 shrink-0 rounded-[22%] border border-border"
          />
          <div className="min-w-0 flex-1 pt-1">
            <p id="install-card-title" className="font-display text-subtitle font-semibold text-fg">
              VFA
            </p>
            <p id="install-card-desc" className="truncate text-small text-fg-muted">
              Matches, tables and the auction.
            </p>
          </div>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={dismiss}
            className="-mt-2 -mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-md text-fg-subtle hover:bg-bg-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-ring"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        {/*
          Real captures of the site at 390×844 (public/install). Decorative in
          the sense that the description already says what the app is, but
          labelled anyway — they are the thing being sold. Dropped on a short
          (landscape) screen, where they would push the card off the top.
        */}
        <ul className="flex gap-2 short:hidden" aria-label="Screenshots">
          {SCREENSHOTS.map((shot) => (
            <li key={shot.src} className="min-w-0 flex-1">
              <Image
                src={shot.src}
                alt={shot.alt}
                width={390}
                height={844}
                sizes="120px"
                className="h-auto max-h-48 w-full rounded-lg border border-border object-cover object-top"
              />
            </li>
          ))}
        </ul>

        {installEvent ? (
          /*
            Install and nothing beside it. A "Not now" would be a second way to
            refuse, and the ✕ above is already that one — two of them only makes
            it unclear which is remembered.
          */
          <Button size="lg" className="w-full pointer-coarse:min-h-11" onClick={install}>
            <Download className="size-4" aria-hidden />
            Install
          </Button>
        ) : (
          /*
            No button can do this without the event. Safari's Share sheet and
            Chrome's menu are the only routes, so the card names the taps rather
            than pretending it can do it for them.
          */
          <p className="flex flex-wrap items-center justify-center gap-1 rounded-lg bg-bg-raised/60 px-3 py-2.5 text-small text-fg-body">
            Tap
            {isIOS ? (
              <Share className="size-4 text-accent-blue" aria-hidden />
            ) : (
              <MoreVertical className="size-4 text-accent-blue" aria-hidden />
            )}
            <span className="font-medium">{isIOS ? "Share" : "Menu"}</span>
            then
            <Plus className="size-4 text-accent-blue" aria-hidden />
            <span className="font-medium">{isIOS ? "Add to Home Screen" : "Install app"}</span>
          </p>
        )}
      </section>
    </div>
  );
}
