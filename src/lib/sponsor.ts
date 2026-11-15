/**
 * The league's sponsor: Cashly, "Official partner". The one place its name,
 * link, copy and placements are set; every partner component reads from here.
 *
 * Turning one placement off is a `false` in `SPONSOR_PLACEMENTS`; turning the
 * whole sponsorship off is `SPONSOR_ON = false`. Nothing is read from the
 * database. Pure, so the switches and the strip rotation are tested.
 */

export const SPONSOR = {
  name: "Cashly",
  url: "https://cashly.mvp.bd/",
  label: "Official partner",
  tagline: "Your money, beautifully clear.",
  line: "Personal finance, made calm",
  pitch: "Free, private, and set up in under a minute.",
} as const;

/** Every sponsor link opens in a new tab and is marked as paid (Google's `sponsored`). */
export const SPONSOR_REL = "sponsored noopener";

/** The master switch. */
export const SPONSOR_ON = true;

export const SPONSOR_PLACEMENT_KEYS = [
  "auctionBar",
  "clubTable",
  "projector",
  "footer",
  "moreScreen",
  "home",
  "dashboard",
  "og",
  "news",
  "liveStrip",
  "season",
  "soldStamp",
] as const;

export type SponsorPlacement = (typeof SPONSOR_PLACEMENT_KEYS)[number];

/** One switch per placement. */
export const SPONSOR_PLACEMENTS: Record<SponsorPlacement, boolean> = {
  auctionBar: true,
  clubTable: true,
  projector: true,
  footer: true,
  moreScreen: true,
  home: true,
  dashboard: true,
  og: true,
  news: true,
  liveStrip: true,
  season: true,
  soldStamp: true,
};

type SponsorConfig = { on: boolean; placements: Record<SponsorPlacement, boolean> };

const CONFIG: SponsorConfig = { on: SPONSOR_ON, placements: SPONSOR_PLACEMENTS };

/** Whether a placement is shown: the master switch and its own switch both on. */
export function sponsorShown(placement: SponsorPlacement, config: SponsorConfig = CONFIG): boolean {
  return config.on && config.placements[placement] === true;
}

/*
  The second sponsor: shop.jawadurrafid, "Official Store Partner". It sits a
  step below Cashly everywhere — smaller, after it, never in Cashly's place —
  and is left out of the auction screens, which stay Cashly's.
*/
export const STORE = {
  name: "shop.jawadurrafid",
  url: "https://shop.jawadurrafid.com/",
  label: "Official Store Partner",
  tagline: "Everything Digital. One Place.",
  line: "eFootball coins, boosters and subscriptions",
  /** Its own mark, keyed out of the shop's banner onto transparency. */
  markSrc: "/sponsors/shop-mark.png",
} as const;

/** The store's master switch. */
export const STORE_ON = true;

export const STORE_PLACEMENT_KEYS = ["home", "footer", "moreScreen", "dashboard"] as const;

export type StorePlacement = (typeof STORE_PLACEMENT_KEYS)[number];

/** One switch per placement. */
export const STORE_PLACEMENTS: Record<StorePlacement, boolean> = {
  home: true,
  footer: true,
  moreScreen: true,
  dashboard: true,
};

type StoreConfig = { on: boolean; placements: Record<StorePlacement, boolean> };

const STORE_CONFIG: StoreConfig = { on: STORE_ON, placements: STORE_PLACEMENTS };

/** Whether the store shows in a placement: its master switch and the placement's both on. */
export function storeShown(placement: StorePlacement, config: StoreConfig = STORE_CONFIG): boolean {
  return config.on && config.placements[placement] === true;
}

/**
 * The season the partnership names ("Season 09 · Official partner: Cashly").
 * When this changes, also update `partnerBar` ("Season 09 Auction …", en and bn)
 * in src/features/auction-live/lib/i18n.ts — that line names the season in text.
 */
export const SPONSOR_SEASON = 9;

/**
 * Whether a season's header carries the partner line: only the sponsored
 * season, and only while it is running or about to. An archived season —
 * Season 01–08, or Season 09 once it has closed — never does.
 */
export function seasonPartnerShown(
  season: { status: string; number: number } | null,
  config: SponsorConfig = CONFIG,
): boolean {
  if (!season || !sponsorShown("season", config)) return false;
  return (season.status === "active" || season.status === "upcoming") && season.number === SPONSOR_SEASON;
}

/** Between seasons: the off-season pages name the partner only if the next season is the sponsored one. */
export function offSeasonPartnerShown(next: number | null, config: SponsorConfig = CONFIG): boolean {
  return next === SPONSOR_SEASON && sponsorShown("season", config);
}

/*
  The website's live strip alternates between the auction status and the
  partner line. Under reduced motion it never rotates: the status stays, and
  the partner line rides along beside it where there is room.
*/
export type StripPhase = "status" | "partner";

/** How long each phase of the live strip stays on screen. */
export const STRIP_ROTATION_MS = 6000;

/** The phases the strip cycles through. */
export function stripPhases(opts: { reduceMotion: boolean; partner: boolean }): StripPhase[] {
  return opts.partner && !opts.reduceMotion ? ["status", "partner"] : ["status"];
}

/** The phase showing after `tick` rotations (the strip starts on the status). */
export function stripPhaseAt(tick: number, phases: readonly StripPhase[]): StripPhase {
  if (phases.length === 0) return "status";
  const i = ((Math.floor(tick) % phases.length) + phases.length) % phases.length;
  return phases[i];
}
