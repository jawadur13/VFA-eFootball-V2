import type { MetadataRoute } from "next";
import { appIcon } from "@/lib/app-icon";

/**
 * What the phone installs.
 *
 * A manifest does not change the site. It is the same pages in a window with no
 * browser chrome — which is the whole appeal and also the whole catch: no URL
 * bar, no reload button, and nothing between the page and the status bar. The
 * safe-area padding in `globals.css` and the `viewport-fit: cover` in
 * `layout.tsx` are the other half of this file.
 *
 * **No service worker, deliberately.** A manifest can be withdrawn; a service
 * worker that has cached a stale shell sits on somebody's phone and cannot be
 * reached from here. Offline is a decision to take on its own, after there are
 * people to take it for — and adding one later is safe, in a way that removing
 * one is not. Losing the connection is *announced* instead (`OfflineNotice`),
 * which needs nothing installed.
 *
 * `id` is fixed rather than derived from `start_url`. It is what the browser
 * uses to decide whether an install is *this* app or a second copy of it, and
 * deriving it means the day `start_url` changes, everyone's installed app
 * quietly becomes a different app.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "VFA — Virtual Football Alliance",
    // What fits under an icon on a home screen. Anything longer is truncated
    // by the launcher, and it truncates without asking.
    short_name: "VFA",
    description:
      "The official platform of the Virtual Football Alliance: tournaments, leagues, fixtures, standings, and stats.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    // The colour behind the app while it is starting, before the page paints.
    // The site's own background, so the splash does not flash white.
    background_color: "#050d1a",
    // The status bar, once it has.
    theme_color: "#050d1a",
    /*
      Any way up (R2). Portrait-only kept a tablet locked sideways-wrong and a
      phone on its side showing a letterboxed column. Every page reflows down to
      a 740×360 landscape phone, so there is nothing left to protect.
    */
    orientation: "any",
    categories: ["sports", "entertainment"],
    lang: "en",
    dir: "ltr",
    icons: [
      { src: appIcon("icon-192.png"), sizes: "192x192", type: "image/png", purpose: "any" },
      { src: appIcon("icon-512.png"), sizes: "512x512", type: "image/png", purpose: "any" },
      /*
        The launcher crops every icon to whatever shape the phone uses. A
        maskable icon is the full square with the mark inside the 80% safe
        circle, so the crop takes background rather than the mark. Without one,
        Android letterboxes the icon inside a white circle.

        Every file comes from the icon theme in use (src/lib/app-icon.ts), so an
        event can change them all in one line. `id` above never changes.
      */
      { src: appIcon("maskable-192.png"), sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: appIcon("maskable-512.png"), sizes: "512x512", type: "image/png", purpose: "maskable" },
      /*
        Themed icons (Android 13+) read only the alpha channel and tint it to
        the wallpaper. A white mark on transparent.
      */
      { src: appIcon("monochrome-512.png"), sizes: "512x512", type: "image/png", purpose: "monochrome" },
    ],
    /*
      Chrome's richer install sheet shows these, and without any it warns
      "Richer PWA Install UI won't be available". The narrow ones are real
      captures of a 390×844 phone at 2x — the same three the install card shows
      (`public/install`) — and the wide one is desktop.
    */
    screenshots: [
      { src: "/install/home.webp", sizes: "780x1688", type: "image/webp", form_factor: "narrow", label: "Home: the season at a glance" },
      { src: "/install/standings.webp", sizes: "780x1688", type: "image/webp", form_factor: "narrow", label: "League standings" },
      { src: "/install/auction.webp", sizes: "780x1688", type: "image/webp", form_factor: "narrow", label: "The player auction" },
      { src: "/screenshots/home-wide.png", sizes: "1280x800", type: "image/png", form_factor: "wide", label: "Home on desktop" },
    ],
    /*
      Long-press the icon and these are the jumps offered: what is on today,
      the tables, the auction, and a manager's own dashboard. Not the admin
      panel: it is not a phone job, and a shortcut into it on a shared handset
      is a door nobody asked for. The dashboard asks for a sign-in like any
      other visit, so its shortcut opens nothing that was not already open.
    */
    shortcuts: [
      {
        name: "Matchday",
        short_name: "Matchday",
        url: "/matchday",
        icons: [{ src: "/icons/shortcut-matchday.png", sizes: "96x96", type: "image/png" }],
      },
      {
        name: "Tables",
        short_name: "Tables",
        url: "/standings",
        icons: [{ src: "/icons/shortcut-tables.png", sizes: "96x96", type: "image/png" }],
      },
      {
        name: "Auction",
        short_name: "Auction",
        url: "/auction",
        icons: [{ src: "/icons/shortcut-auction.png", sizes: "96x96", type: "image/png" }],
      },
      {
        name: "Dashboard",
        short_name: "Dashboard",
        url: "/dashboard",
        icons: [{ src: "/icons/shortcut-dashboard.png", sizes: "96x96", type: "image/png" }],
      },
    ],
  };
}
