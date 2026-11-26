/**
 * The one switch for the Season 09 auction promotion.
 *
 * While true: the website's auction strip under the header (shown at full
 * height from the first paint), the "S09 Auction" entry in the header menus and
 * the phone menu (with a "Rules" link to /auction-rule beside it), a banner near
 * the top of the home page, and /auction-rule in the sitemap. The
 * /auction-rule page itself works either way. While false, the strip and the
 * menu entry still appear for an auction in setup, live or paused.
 *
 * No end date on purpose — the owner will say when the auction is over. Then
 * set this to false (or remove the feature: see README.md beside this file).
 */
export const AUCTION_PROMO = false; // Off since the Season 09 auction was confirmed (Nov 2026).

/** The season the auction is for, as the menus and the strip label it. */
export const AUCTION_SEASON = "S09";

export const AUCTION_HREF = "/auction-rule";

/** The live auction (src/features/auction-live), linked from the same nav entries. */
export const AUCTION_LIVE_HREF = "/auction";

/**
 * When the auction starts: Sunday 22 November 2026, 9:00 PM Bangladesh time.
 * The announcement on the home page, the strip under the header, the live
 * page's "starting soon" card and the manager's dashboard all read this. When
 * the admin actually presses Start, the live status takes over everywhere.
 */
export const AUCTION_STARTS_AT = "2026-11-22T21:00:00+06:00";

/** How to join, for managers and for visitors: steps and the demo video. */
export const AUCTION_GUIDE_HREF = "/auction/guide";

/**
 * The demo video on the guide page, or null for "coming soon".
 *
 * Either paste a YouTube link (any form: watch, youtu.be, shorts):
 *   { kind: "youtube", url: "https://youtu.be/XXXXXXXXXXX" }
 * or put an .mp4 in public/videos/ (keep it under ~20 MB):
 *   { kind: "file", src: "/videos/auction-guide.mp4" }
 */
export const AUCTION_GUIDE_VIDEO: GuideVideo | null = null;

export type GuideVideo = { kind: "youtube"; url: string } | { kind: "file"; src: string };
