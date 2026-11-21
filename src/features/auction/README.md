# Season 09 auction explainer (temporary)

The bilingual (English / বাংলা) explainer and simulator for the Season 09 100 CR
auction, served at **/auction-rule**. Ported from the standalone
"VFA - Auction Explainer" site; copy, numbers and tests are unchanged.

| Path | What |
|---|---|
| `lib/auction.ts` + `auction.test.ts` | Pure auction rules and their tests (run by `npm test`) |
| `data/` | Player names and the scenario cards (checked against the engine by the tests) |
| `i18n/en.ts`, `bn.ts` | All copy, byte-identical to the original. `context.tsx` = language state |
| `components/` | Page sections. `SubNav` replaces the original top bar (section links + language switch) |
| `AuctionExplainer.tsx` | The page body, wrapped in `.auction-scope` |
| `promo.ts` | `AUCTION_PROMO`, the one switch for the website strip and menu entry, home banner and sitemap entry; `AUCTION_SEASON` ("S09"), the label they use |
| `promo-links.tsx` | The home banner. The header strip and menu entries live in `src/components/web-shell/` (see below) |

Language: the switch in the section bar, remembered per browser (`localStorage`
key `vfa-s9-lang`); `?lang=bn` / `?lang=en` forces one.

Colours are `auc-*` utilities (`text-auc-muted`, `bg-auc-elev`, …) so they never
meet the site's own `muted`, `gold`, `bg` tokens; every other style is under
`.auction-scope`.

## Turning the promotion off

Set `AUCTION_PROMO = false` in `promo.ts`. The home banner, the sitemap entry and the
menus' "Rules" link disappear, and the website strip and "S09 Auction" menu entry
show only while an auction is in setup, live or paused. /auction-rule keeps working
for anyone with the link.

## Removing the feature

1. Delete `src/features/auction/` (this folder).
2. Delete `src/app/(public)/auction-rule/`.
3. In `src/app/globals.css`, delete the block from
   `/* --- Season 09 auction explainer (remove with src/features/auction) --- */`
   to `/* --- end Season 09 auction explainer --- */` (the end of the file).
4. Delete these lines (each is marked or is a one-line component):
   - `src/app/(public)/page.tsx` — `import { AuctionHomeBanner } …` and `<AuctionHomeBanner />`
   - `src/app/sitemap.ts` — `import { AUCTION_PROMO } …` and
     `...(AUCTION_PROMO ? [{ path: "auction-rule", … }] : []),`

   The website header's auction pieces in `src/components/web-shell/` import
   `promo.ts`, so they go too:
   - Delete `auction-link.tsx` and `auction-state.tsx`. In `live-strip.tsx`, delete
     `LiveStrip` and the strip part of `WebHeaderFallback`. Keep the 64px header
     placeholder, because `src/app/(public)/layout.tsx` uses it.
   - `web-header.tsx` — delete:
     - the `AUCTION_PROMO`, `AuctionLink`, `auction-state` and `LiveStrip` imports;
     - `feed`, `auctionState`, `auction` and `showAuction`;
     - `<AuctionFeed />`, `<LiveStrip … />` and both `<AuctionLink … />` blocks;
     - the `auction` prop on `<MobileDrawer>`.
   - `mobile-drawer.tsx` — the `auction` prop and its `<AuctionLink>`.
   - `nav-model.ts` — delete:
     - the `promo.ts` import;
     - `AuctionState`, `AUCTION_UNKNOWN`, `StripTone`, `auctionStrip`, `showAuctionEntry`
       and `auctionEntry`;
     - the two auction hrefs inside `condensedMoreActive`.

     Delete their tests in `nav-model.test.ts` too.

   Search for `auction` in those files if anything has moved.
5. No `public/auction/` folder was created — the page uses the site's own
   `/logos/VFA_banner.webp` (the same file the explainer shipped).
6. The live auction (Season 09) is a separate feature; remove it with the explainer:
   - Delete `src/features/auction-live/`, `src/app/(public)/auction/`,
     `src/app/dashboard/auction/` and `src/app/admin/auction/`.
   - `src/app/dashboard/dashboard-nav.tsx:13` — the `/dashboard/auction` item (and the
     `AUCTION_PROMO` import at line 6 (delete it too, or the build breaks).
   - `src/app/admin/layout.tsx:97` — the `/admin/auction` NAV entry.
   - Website header: the strip and the "S09 Auction" entry use `AUCTION_LIVE_HREF` and
     `useOpenAuction()`; they go with step 4. In the app shell, the tab bar
     (`src/components/app-shell/tab-bar.tsx`) and the More screen's auction row
     (`src/components/app-shell/auction-bid-row.tsx`) also read `useOpenAuction()`.
   - **Keep migrations 0049–0052.** The tables hold the auction's record (lots, bids,
     squads, events); dropping them loses it.
7. `npm run typecheck && npm run lint && npm test` — the test count drops by the explainer's tests and by the `src/features/auction-live` test files too; just run `npm test` and expect it to pass.
8. Harmless leftovers: the `auction.run` capability (migrations/permissions) and the auction comment in `supabase-browser.ts`.

## The start-time announcement and the how-to-join guide (Season 09)

- **When:** `AUCTION_STARTS_AT` in `promo.ts` (Sunday 22 November 2026, 9:00 PM, Bangladesh time).
  - These read it: the home card (`announcement.tsx`), the strip under the header (`live-strip.tsx` via `auctionStrip(..., when)`), the live page's "Starting soon" card (`UpcomingView.tsx`) and the manager dashboard banner (`src/app/dashboard/auction-banner.tsx`).
  - Words and countdown come from `lib/start.ts`.
- **Guide:** `/auction/guide` (`guide.tsx`, page in `src/app/(public)/auction/guide/`), in English and Bangla.
- **Demo video:** set `AUCTION_GUIDE_VIDEO` in `promo.ts`.
  - A YouTube link: `{ kind: "youtube", url: "https://youtu.be/…" }`.
  - Or an mp4 in `public/videos/`: `{ kind: "file", src: "/videos/auction-guide.mp4" }`.
  - `null` shows "coming soon".
  - The CSP already allows `www.youtube-nocookie.com` frames and `media-src 'self'`.
- **To remove:** delete `announcement.tsx`, `guide.tsx`, `lib/start.ts` and its test, `hooks/use-now.ts`, the guide route and its sitemap line.
  - Then drop the `when` argument where `auctionStrip` is called.
