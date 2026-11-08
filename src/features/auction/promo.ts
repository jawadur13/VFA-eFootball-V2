/**
 * The one switch for the Season 09 auction promotion.
 *
 * While true: an "Auction S09" entry in the public nav (desktop "More" menu and the phone
 * menu), a banner near the top of the home page, and /auction-rule in the
 * sitemap, plus a "Live auction" link (AUCTION_LIVE_HREF, /auction) beside it
 * in the same menus. The /auction-rule page itself works either way.
 *
 * No end date on purpose — the owner will say when the auction is over. Then
 * set this to false (or remove the feature: see README.md beside this file).
 */
export const AUCTION_PROMO = true;

export const AUCTION_HREF = "/auction-rule";

/** The live auction (src/features/auction-live), linked from the same nav entries. */
export const AUCTION_LIVE_HREF = "/auction";
