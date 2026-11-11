/**
 * The default share card, built from the hero banner.
 *
 * Committed as a file rather than generated at request time: it never changes
 * between deploys, and a static jpg is the one thing every scraper agrees on.
 * WhatsApp in particular will not render the webp original, which is why this
 * exists at all rather than pointing og:image at the banner in /public/logos.
 *
 *   node scripts/make-og.mjs
 */

import sharp from "sharp";
import { stat } from "node:fs/promises";

const SOURCE = "public/logos/VFA_banner.webp";
const TARGET = "public/og.jpg";

/** 1200×630 is what Facebook, WhatsApp, Discord and X all size against. */
const WIDTH = 1200;
const HEIGHT = 630;

/**
 * Under 300KB.
 *
 * WhatsApp gives up on a preview image over roughly 300KB and shows the link
 * with no picture at all — which is the exact failure this card is fixing.
 */
const BUDGET = 300 * 1024;

/*
  The partner's corner line (src/lib/sponsor.ts, placement "og"), the same one
  the generated cards carry: Cashly's mark and "Official partner: Cashly", on a
  dark pill so it reads over any part of the banner. Copied geometry from
  public/sponsors/cashly-mark.svg; colours from globals.css.
*/
const PARTNER = { width: 268, height: 52, right: 28, bottom: 26 };
const partnerSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PARTNER.width}" height="${PARTNER.height}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0F172A"/><stop offset="1" stop-color="#1E3A8A"/></linearGradient></defs>
  <rect width="${PARTNER.width}" height="${PARTNER.height}" rx="26" fill="#050d1a" fill-opacity="0.82"/>
  <g transform="translate(10 10) scale(0.5)">
    <rect width="64" height="64" rx="16" fill="url(#g)"/>
    <path d="M42.6 21.4A15 15 0 1 0 42.6 42.6" fill="none" stroke="#D4B483" stroke-width="7" stroke-linecap="round"/>
    <circle cx="44.5" cy="32" r="3.6" fill="#F1F5F9"/>
  </g>
  <text x="54" y="33" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="19" fill="#d7e3ff">Official partner: <tspan font-weight="700" fill="#ffffff">Cashly</tspan></text>
</svg>`;

const info = await sharp(SOURCE)
  // The banner is 16:9 and the card is wider; cover crops the top and bottom
  // rather than letterboxing, and the crest sits centred in what survives.
  .resize(WIDTH, HEIGHT, { fit: "cover" })
  .composite([
    {
      input: Buffer.from(partnerSvg),
      left: WIDTH - PARTNER.width - PARTNER.right,
      top: HEIGHT - PARTNER.height - PARTNER.bottom,
    },
  ])
  .jpeg({ quality: 82, mozjpeg: true })
  .toFile(TARGET);

const { size } = await stat(TARGET);
const kb = Math.round(size / 1024);

console.log(`${TARGET}  ${info.width}×${info.height}  ${kb}KB`);

if (size > BUDGET) {
  console.error(`too heavy: ${kb}KB is over the ${BUDGET / 1024}KB budget`);
  process.exit(1);
}
