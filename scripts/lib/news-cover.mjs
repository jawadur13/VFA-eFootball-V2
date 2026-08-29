/**
 * A cover picture for a news article, built from the league's own assets.
 *
 * **Why these and not photographs.** Two reasons, and either alone decides it.
 * `next.config.ts` allows remote images from Supabase storage and nowhere else,
 * so a link to a picture somewhere on the web renders as nothing at all. And
 * eFootball artwork belongs to Konami and photographs of real footballers
 * belong to the agencies that took them — putting either on a public site is a
 * real exposure, not a theoretical one.
 *
 * So a cover is composed here from what VFA owns: its own wordmark, the four
 * competition logos, and the club crests already in storage. The result is
 * plainer than a stadium photograph and it is the league's, which on a page
 * that is otherwise a record of the league is the better trade.
 *
 * 1200×630 — the size Facebook, WhatsApp and Discord all measure against, so
 * one image serves both the article page and the share card.
 */
import sharp from "sharp";
import { readFileSync } from "node:fs";

export const WIDTH = 1200;
export const HEIGHT = 630;

/** The site's own palette, so a cover looks like it belongs to the page. */
const INK = {
  bg: "#050d1a",
  raised: "#20365c",
  line: "#2a4570",
  fg: "#f4f7fd",
  muted: "#9fb2d4",
};

/** The accent each competition is drawn in on the site. */
const ACCENT = {
  VPL: "#5aa5ff",
  VCL: "#7b6cf6",
  VCC: "#f0a13c",
  VSS: "#3fb98b",
  VFA: "#5aa5ff",
};

const LOGO = {
  VPL: "public/logos/VFA_Premier_League_logo.webp",
  VCL: "public/logos/VFA_Champions_League_logo.webp",
  VCC: "public/logos/VFA_Crown_Cup_logo.webp",
  VSS: "public/logos/VFA_Super_Shield_logo.webp",
  VFA: "public/logos/VFA_logo.webp",
};

/** XML will not take a bare ampersand, and club names have them. */
const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

/**
 * Break a headline across lines that fit.
 *
 * Measured in characters rather than pixels: the font is not loaded here, and
 * a rough count that never overflows beats an exact one that needs a font
 * metric library. Long words are left alone rather than hyphenated.
 */
function wrap(text, perLine) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > perLine && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * One cover.
 *
 * `kicker` is the small line above the headline — a season, a competition, a
 * date. `crests` are up to two club crest buffers, drawn bottom-right where
 * they read as a subject rather than as decoration.
 */
export async function drawCover({ kicker, headline, badge = "VFA", crests = [] }) {
  const accent = ACCENT[badge] ?? ACCENT.VFA;
  const lines = wrap(headline, headline.length > 60 ? 30 : 26);
  const size = lines.length > 3 ? 54 : lines.length > 2 ? 62 : 72;
  const top = 250 - (lines.length - 1) * (size * 0.5);

  const svg = `<svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="wash" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${INK.raised}" stop-opacity="0.55"/>
      <stop offset="60%" stop-color="${INK.bg}" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="${INK.bg}"/>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#wash)"/>
  <rect x="0" y="0" width="10" height="${HEIGHT}" fill="${accent}"/>
  <rect x="72" y="${HEIGHT - 92}" width="${WIDTH - 144}" height="1" fill="${INK.line}"/>
  <text x="72" y="140" font-family="Segoe UI, Arial, sans-serif" font-size="26"
        font-weight="600" letter-spacing="3" fill="${accent}">${esc(kicker.toUpperCase())}</text>
  ${lines
    .map(
      (l, i) =>
        `<text x="72" y="${top + i * (size + 12)}" font-family="Segoe UI, Arial, sans-serif" ` +
        `font-size="${size}" font-weight="700" fill="${INK.fg}">${esc(l)}</text>`,
    )
    .join("\n  ")}
  <text x="72" y="${HEIGHT - 48}" font-family="Segoe UI, Arial, sans-serif" font-size="24"
        font-weight="600" letter-spacing="2" fill="${INK.muted}">VFA eFOOTBALL</text>
</svg>`;

  const layers = [{ input: Buffer.from(svg), top: 0, left: 0 }];

  // The competition mark, top right.
  const mark = LOGO[badge] ?? LOGO.VFA;
  layers.push({
    input: await sharp(readFileSync(mark))
      .resize(120, 120, { fit: "inside", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer(),
    top: 56,
    left: WIDTH - 192,
  });

  // Club crests, bottom right, the second tucked behind the first.
  const placed = crests.filter(Boolean).slice(0, 2);
  for (const [i, crest] of placed.entries()) {
    layers.push({
      input: await sharp(crest)
        .resize(132, 132, { fit: "inside", background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toBuffer(),
      top: HEIGHT - 232,
      left: WIDTH - 200 - i * 150,
    });
  }

  return sharp({
    create: {
      width: WIDTH,
      height: HEIGHT,
      channels: 4,
      background: { r: 5, g: 13, b: 26, alpha: 1 },
    },
  })
    .composite(layers)
    .jpeg({ quality: 84, mozjpeg: true })
    .toBuffer();
}
