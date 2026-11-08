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
| `promo.ts` | `AUCTION_PROMO` — the one switch for the nav entry, home banner and sitemap entry |
| `promo-links.tsx` | The nav entries (desktop "More" dropdown, phone menu): "Auction" and "Live auction" (/auction), and the home banner |

Language: the switch in the section bar, remembered per browser (`localStorage`
key `vfa-s9-lang`); `?lang=bn` / `?lang=en` forces one.

Colours are `auc-*` utilities (`text-auc-muted`, `bg-auc-elev`, …) so they never
meet the site's own `muted`, `gold`, `bg` tokens; every other style is under
`.auction-scope`.

## Turning the promotion off

Set `AUCTION_PROMO = false` in `promo.ts`. The nav entry, the home banner and the
sitemap entry disappear; /auction-rule keeps working for anyone with the link.

## Removing the feature

1. Delete `src/features/auction/` (this folder).
2. Delete `src/app/(public)/auction-rule/`.
3. In `src/app/globals.css`, delete the block from
   `/* --- Season 09 auction explainer (remove with src/features/auction) --- */`
   to `/* --- end Season 09 auction explainer --- */` (the end of the file).
4. Delete these 7 lines (each is marked or is a one-line component):
   - `src/components/public/public-nav.tsx:9` — `import { AuctionNavLink } …`
   - `src/components/public/public-nav.tsx:306` — `{group.label === "More" ? <AuctionNavLink variant="menu" /> : null}`
   - `src/components/public/public-nav.tsx:387` — `<AuctionNavLink variant="drawer" />`
   - `src/app/(public)/page.tsx:24` — `import { AuctionHomeBanner } …`
   - `src/app/(public)/page.tsx:188` — `<AuctionHomeBanner />` (and the blank line after it)
   - `src/app/sitemap.ts:5` — `import { AUCTION_PROMO } …`
   - `src/app/sitemap.ts:46` — `...(AUCTION_PROMO ? [{ path: "auction-rule", … }] : []),`

   Line numbers are as of the commit that added the feature; search for
   `auction` in those three files if they have moved. The "Live auction"
   links in the menu and drawer live inside `AuctionNavLink` (`promo-links.tsx`),
   so they go with this folder and need no extra lines in `public-nav.tsx`.
5. No `public/auction/` folder was created — the page uses the site's own
   `/logos/VFA_banner.webp` (the same file the explainer shipped).
6. The live auction (Season 09) is a separate feature; remove it with the explainer:
   - Delete `src/features/auction-live/`, `src/app/(public)/auction/`,
     `src/app/dashboard/auction/` and `src/app/admin/auction/`.
   - `src/app/dashboard/dashboard-nav.tsx:13` — the `/dashboard/auction` item (and the
     `AUCTION_PROMO` import at line 6 (delete it too, or the build breaks).
   - `src/app/admin/layout.tsx:97` — the `/admin/auction` NAV entry.
   - Public nav: the "Live auction" links are in `src/features/auction/promo-links.tsx`
     (`AuctionNavLink`, both variants) and `AUCTION_LIVE_HREF` in `promo.ts`; both go with
     step 1.
   - **Keep migrations 0049–0052.** The tables hold the auction's record (lots, bids,
     squads, events); dropping them loses it.
7. `npm run typecheck && npm run lint && npm test` — the test count drops by the explainer's tests and by the `src/features/auction-live` test files too; just run `npm test` and expect it to pass.
8. Harmless leftovers: the `auction.run` capability (migrations/permissions) and the auction comment in `supabase-browser.ts`.
