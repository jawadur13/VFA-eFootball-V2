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

const info = await sharp(SOURCE)
  // The banner is 16:9 and the card is wider; cover crops the top and bottom
  // rather than letterboxing, and the crest sits centred in what survives.
  .resize(WIDTH, HEIGHT, { fit: "cover" })
  .jpeg({ quality: 82, mozjpeg: true })
  .toFile(TARGET);

const { size } = await stat(TARGET);
const kb = Math.round(size / 1024);

console.log(`${TARGET}  ${info.width}×${info.height}  ${kb}KB`);

if (size > BUDGET) {
  console.error(`too heavy: ${kb}KB is over the ${BUDGET / 1024}KB budget`);
  process.exit(1);
}
