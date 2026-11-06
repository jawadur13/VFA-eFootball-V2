import type { MetadataRoute } from "next";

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
 * one is not.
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
    orientation: "portrait-primary",
    categories: ["sports", "entertainment"],
    lang: "en",
    dir: "ltr",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      /*
        The launcher crops every icon to whatever shape the phone uses. A
        maskable icon is the mark on a filled tile with a wide margin, so the
        crop takes background rather than the badge. Without one, Android
        letterboxes the icon inside a white circle.
      */
      {
        src: "/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    /*
      Chrome's richer install sheet shows these, and without any it warns
      "Richer PWA Install UI won't be available". Narrow for phones, wide for
      desktop; captured from the live site.
    */
    screenshots: [
      { src: "/screenshots/home-narrow.png", sizes: "540x1170", type: "image/png", form_factor: "narrow", label: "Home: the gameweek and latest results" },
      { src: "/screenshots/standings-narrow.png", sizes: "540x1170", type: "image/png", form_factor: "narrow", label: "Standings" },
      { src: "/screenshots/home-wide.png", sizes: "1280x800", type: "image/png", form_factor: "wide", label: "Home on desktop" },
    ],
    /*
      Long-press the icon and these are the jumps offered. Deliberately the
      three a phone is opened for — what is on, what happened, and the table.
      Not the admin panel: it is not a phone job, and a shortcut into it on a
      shared handset is a door nobody asked for.
    */
    shortcuts: [
      { name: "Fixtures", short_name: "Fixtures", url: "/fixtures" },
      { name: "Results", short_name: "Results", url: "/results" },
      { name: "Standings", short_name: "Standings", url: "/standings" },
    ],
  };
}
