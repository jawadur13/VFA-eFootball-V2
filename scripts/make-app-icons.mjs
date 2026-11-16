#!/usr/bin/env node
/**
 * Every app icon, for every icon theme, from one SVG per theme.
 *
 *   node scripts/make-app-icons.mjs            all themes in scripts/app-icons/
 *   node scripts/make-app-icons.mjs default    one theme
 *
 * A theme is two files in scripts/app-icons/:
 *   <theme>.svg       512×512, full-bleed background, the mark inside the
 *                     maskable safe circle (radius 204.8 around the centre)
 *   <theme>.mono.svg  the same mark in white on transparent (Android 13+
 *                     themed icons read only the alpha)
 *
 * It writes public/icons/themes/<theme>/:
 *   icon-192.png, icon-512.png   "any": the tile with rounded corners
 *   maskable-192.png, -512.png   "maskable": the full square; the launcher crops it
 *   monochrome-512.png           "monochrome"
 *   apple-icon.png (180)         iOS: a full square, iOS rounds it
 *   icon.png (256)               the tab icon for browsers that take a PNG
 *   favicon.ico (16, 32, 48)
 *
 * Each theme has its own folder, so switching themes changes every icon URL
 * and no browser keeps showing a cached old one. The theme in use is chosen in
 * src/lib/app-icon.ts; this script also copies that theme's favicon.ico to
 * public/favicon.ico, which browsers request whatever the page says.
 *
 * Draw a new theme: copy default.svg and default.mono.svg to <name>.svg and
 * <name>.mono.svg, change them, run this, add the name to APP_ICON_THEMES.
 */
import sharp from "sharp";
import { mkdirSync, readFileSync, readdirSync, writeFileSync, copyFileSync } from "node:fs";

const SRC = "scripts/app-icons";
const OUT = "public/icons/themes";

const themes = process.argv.slice(2).length
  ? process.argv.slice(2)
  : readdirSync(SRC).filter((f) => f.endsWith(".svg") && !f.endsWith(".mono.svg")).map((f) => f.slice(0, -4));

/** A rounded-corner mask: 22% radius, the usual app-tile curve. */
const rounded = (size) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${Math.round(size * 0.22)}" fill="#fff"/></svg>`,
  );

const render = (svg, size) => sharp(svg, { density: Math.ceil((72 * size) / 512) * 2 }).resize(size, size);

async function tile(svg, size, round) {
  let img = render(svg, size);
  if (round) img = sharp(await img.png().toBuffer()).composite([{ input: rounded(size), blend: "dest-in" }]);
  return img.png({ compressionLevel: 9 }).toBuffer();
}

/** A .ico holding PNG images (valid since Windows Vista; every browser reads it). */
function ico(pngs) {
  const header = Buffer.alloc(6 + 16 * pngs.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  let offset = header.length;
  pngs.forEach(({ size, data }, i) => {
    const e = 6 + 16 * i;
    header.writeUInt8(size >= 256 ? 0 : size, e);
    header.writeUInt8(size >= 256 ? 0 : size, e + 1);
    header.writeUInt16LE(1, e + 4);
    header.writeUInt16LE(32, e + 6);
    header.writeUInt32LE(data.length, e + 8);
    header.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...pngs.map((p) => p.data)]);
}

for (const theme of themes) {
  const svg = readFileSync(`${SRC}/${theme}.svg`);
  const mono = readFileSync(`${SRC}/${theme}.mono.svg`);
  const dir = `${OUT}/${theme}`;
  mkdirSync(dir, { recursive: true });
  const write = (name, buf) => {
    writeFileSync(`${dir}/${name}`, buf);
    console.log(`  ${dir}/${name}  ${buf.length} bytes`);
  };
  write("icon-192.png", await tile(svg, 192, true));
  write("icon-512.png", await tile(svg, 512, true));
  write("icon.png", await tile(svg, 256, true));
  write("maskable-192.png", await tile(svg, 192, false));
  write("maskable-512.png", await tile(svg, 512, false));
  write("monochrome-512.png", await render(mono, 512).png({ compressionLevel: 9 }).toBuffer());
  write("apple-icon.png", await render(svg, 180).flatten({ background: "#050d1a" }).png({ compressionLevel: 9 }).toBuffer());
  write(
    "favicon.ico",
    ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await tile(svg, size, true) })))),
  );
}

// The bare /favicon.ico follows the theme in use.
const active = readFileSync("src/lib/app-icon.ts", "utf8").match(/APP_ICON_THEME\s*(?::[^=]+)?=\s*"([^"]+)"/)?.[1];
if (active) {
  copyFileSync(`${OUT}/${active}/favicon.ico`, "public/favicon.ico");
  console.log(`  public/favicon.ico  ← ${active}`);
}
