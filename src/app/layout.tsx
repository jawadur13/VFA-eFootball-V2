import type { Metadata, Viewport } from "next";
import { Hind_Siliguri, Inter, Sora } from "next/font/google";
import { Suspense } from "react";
import { OfflineNotice } from "@/components/app-shell/offline-notice";
import { PressFeedback } from "@/components/app-shell/press-feedback";
import { PullToRefresh } from "@/components/app-shell/pull-to-refresh";
import { NavigationProgress } from "@/components/navigation-progress";
import { ShellScript } from "@/components/shell-script";
import { RestoringScript } from "@/components/ui/restoring-script";
import { ThemeScript } from "@/components/ui/theme-script";
import { Toaster } from "@/components/ui/sonner";
import { SITE_URL } from "@/lib/site-url";
import { DEFAULT_OG_IMAGE, OG_BASE } from "@/lib/og";
import "./globals.css";
import { appIcon } from "@/lib/app-icon";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const sora = Sora({
  variable: "--font-sora",
  subsets: ["latin"],
});

/*
  Bangla, site-wide. Not a variable font, so the weights are named. It sits
  behind Inter and Sora in `--font-sans` / `--font-display` (globals.css):
  Latin text keeps the site's faces and Bangla glyphs fall through to this one.
*/
const hindSiliguri = Hind_Siliguri({
  variable: "--font-hind-siliguri",
  subsets: ["bengali"],
  weight: ["400", "500", "600", "700"],
  // Most pages are English: fetch the Bengali files only when Bangla text needs them.
  preload: false,
});

const siteName = "Virtual Football Alliance";
const description =
  "The official platform of the Virtual Football Alliance: tournaments, leagues, fixtures, standings, and stats.";

/*
  `viewport-fit: cover` is what lets the page reach under the notch and the home
  indicator — and what makes `env(safe-area-inset-*)` mean anything. Without it
  those insets are all zero and the padding in `globals.css` does nothing.

  The pair matters: cover alone would put the sticky nav under the clock. The
  insets alone would do nothing. Neither is useful without the other.

  `themeColor` is the status bar in an installed app, and the address bar in
  Chrome on Android. The dark page colour; a device that chose Light gets the
  light one from ThemeScript / use-theme.ts, which rewrite this meta.
*/
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#050d1a",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // Declared here rather than as an app/icon file so a route can replace it —
  // a club page shows that club's crest in the tab.
  icons: {
    // The icon theme in use (src/lib/app-icon.ts).
    icon: [{ url: appIcon("favicon.ico"), sizes: "16x16 32x32 48x48" }, { url: appIcon("icon.png") }],
    apple: appIcon("apple-icon.png"),
  },
  title: { template: "%s — VFA", default: "VFA — Virtual Football Alliance" },
  // Crawlers off (src/app/robots.ts): no page asks to be indexed.
  robots: { index: false, follow: false },
  description,
  applicationName: siteName,
  /*
    iOS reads none of the manifest's display settings; these are its own.

    `black-translucent` lets the page run under the status bar, which is what
    `viewport-fit: cover` and the safe-area padding are for — the clock sits on
    the app bar's own colour instead of a grey strip. `capable` is the
    standalone switch (emitted as `mobile-web-app-capable`).

    Startup images are the splash iOS shows while the page loads. It matches
    them by exact device size, so each is listed with its media query: the
    three most common current iPhone screens, the badge centred on the site
    background. A phone that matches none gets a plain background-colour
    splash, which is harmless. Portrait only, by design: iOS opens a
    home-screen app in portrait, and a landscape set would double the images
    for a splash that shows for a moment.
  */
  appleWebApp: {
    capable: true,
    title: "VFA",
    statusBarStyle: "black-translucent",
    startupImage: [
      {
        url: "/install/startup-1170x2532.png",
        media:
          "(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
      {
        url: "/install/startup-1179x2556.png",
        media:
          "(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
      {
        url: "/install/startup-1290x2796.png",
        media:
          "(device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
    ],
  },
  /*
    Next writes only the standard `mobile-web-app-capable` for `capable`.
    iOS before 17.4 still looks for its own prefixed name, so it is said once
    more, by hand.
  */
  other: { "apple-mobile-web-app-capable": "yes" },
  /*
    Every page canonical to itself.

    The site answers on more than one host — the vercel.app address still
    resolves and redirects here — and `/fixtures?competition=vpl&round=3` is the
    same page as `/fixtures` as far as a crawler is concerned. Without this
    there was no `<link rel="canonical">` anywhere on the site, so which URL got
    indexed was Google's guess.

    `"./"` rather than `"/"`: the same trick as `OG_BASE.url`, and for the same
    reason. An absolute `"/"` would make every page claim to be the home page.
    No route sets `alternates` of its own, so this one reaches all of them.
  */
  alternates: { canonical: "./" },
  /*
    No title or description here either.

    Next fills og:title from the page's own `title` — but only where the
    inherited block has not already named one, and this block is inherited by
    every page that does not set `openGraph` itself. Spelling them out is what
    made /records and /seasons share as "VFA — Virtual Football Alliance".
  */
  openGraph: {
    ...OG_BASE,
    type: "website",
    images: [DEFAULT_OG_IMAGE],
  },
  /*
    Card only — no title, description or image.

    Next fills those in from `openGraph` for whichever page is being rendered,
    but only where they are absent here. Spelling them out at the root is what
    made every link on X read "VFA — Virtual Football Alliance" while the same
    link on Discord correctly named the match.
  */
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${sora.variable} ${hindSiliguri.variable} h-full antialiased`}
      // `data-shell` and `data-theme` are written by ShellScript / ThemeScript before React hydrates.
      suppressHydrationWarning
    >
      <head>
        {/* Installed app or browser tab, decided before first paint (spec §4.1). */}
        <ShellScript />
        {/* Light, if this device chose it, before first paint (lib/theme.ts). */}
        <ThemeScript />
        {/* Remembered filters on their way (lib/filter-memory.ts): the list waits instead of flashing. */}
        <RestoringScript />
      </head>
      <body className="min-h-full flex flex-col bg-bg text-fg-body">
        {/*
          Chrome fires `beforeinstallprompt` once, often before React has
          hydrated, and the install card's own listener used to miss it — so the
          card fell back to "Menu → Install app" instead of a one-tap Install.
          Caught here, before any bundle loads, and picked up by the card.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              'addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__vfaInstall=e;dispatchEvent(new Event("vfa:installable"))})',
          }}
        />
        {/* Reads the search params, so it suspends; nothing else waits on it. */}
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>
        {children}
        {/* Every shell — website, app, dashboard, admin. No service worker. */}
        <OfflineNotice />
        {/* App shell only (each checks data-shell itself): touch feedback, pull to refresh. Screen transitions are public-only: (public)/layout.tsx. */}
        <PressFeedback />
        {/* Matchday, Tables, a match and the auction, in the app shell. */}
        <Suspense fallback={null}>
          <PullToRefresh />
        </Suspense>
        <Toaster />
      </body>
    </html>
  );
}
