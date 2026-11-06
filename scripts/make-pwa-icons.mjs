#!/usr/bin/env node
/**
 * The icons an installed app needs, from the VFA logo.
 *
 * Android wants 192 and 512, and it wants a **maskable** one: the launcher
 * crops every icon to whatever shape that phone uses — circle, squircle,
 * teardrop — and an icon drawn to its own edges loses its edges. A maskable
 * icon is the same mark on a filled square with a wide margin, so the crop
 * takes background and not the logo.
 *
 * That is why there are two 512s. The plain one is what a browser shows in a
 * list; the maskable one is what the home screen cuts up.
 *
 * `public/icon.png` (256) already existed and is left alone. `public/favicon.ico`
 * (32) and `public/apple-icon.png` (180, under 10 KB) are written here: the first
 * so a bare `/favicon.ico` request — which browsers and crawlers make whatever
 * the page says — finds a file instead of a 404, the second small because iOS
 * fetches it on every home-screen add and a 35 KB touch icon is wasted bytes.
 *
 *   node scripts/make-pwa-icons.mjs
 */
import sharp from "sharp";
import { readFileSync, writeFileSync } from "node:fs";

const SOURCE = "public/logos/VFA_logo.webp";
/** The site's own background, so the maskable padding is not a white square. */
const BACKGROUND = { r: 5, g: 13, b: 26, alpha: 1 };

/**
 * The safe zone. Android guarantees only the middle 80% survives the crop, and
 * in practice a circle mask takes more at the corners, so the mark is drawn at
 * 60% and centred — comfortably inside whatever shape it lands in.
 */
const SAFE = 0.6;

const logo = readFileSync(SOURCE);

async function plain(size, out) {
  await sharp(logo)
    .resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    // A palette PNG: the mark is flat colour, 256 of them lose nothing at the
    // size a launcher draws this, and 512×512 goes from 241 KB to about 60.
    .png({ compressionLevel: 9, palette: true, quality: 90 })
    .toFile(out);
  console.log(`  ${out}  ${size}×${size}  transparent`);
}

async function maskable(size, out) {
  const inner = Math.round(size * SAFE);
  const mark = await sharp(logo)
    .resize(inner, inner, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: BACKGROUND } })
    .composite([{ input: mark, gravity: "centre" }])
    .png({ compressionLevel: 9, palette: true, quality: 90 })
    .toFile(out);
  console.log(`  ${out}  ${size}×${size}  maskable, mark at ${Math.round(SAFE * 100)}%`);
}

/** A favicon.ico holding one PNG image — valid since Windows Vista, and every browser reads it. */
async function favicon(size, out) {
  const png = await sharp(logo)
    .resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png({ compressionLevel: 9, palette: true, quality: 90 })
    .toBuffer();
  const header = Buffer.alloc(22);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(1, 4); // one image
  header.writeUInt8(size, 6); // width
  header.writeUInt8(size, 7); // height
  header.writeUInt16LE(1, 10); // colour planes
  header.writeUInt16LE(32, 12); // bits per pixel
  header.writeUInt32LE(png.length, 14); // image size
  header.writeUInt32LE(22, 18); // offset of the image data
  writeFileSync(out, Buffer.concat([header, png]));
  console.log(`  ${out}  ${size}×${size}  ${png.length + 22} bytes`);
}

async function touch(size, out) {
  await sharp(logo)
    .resize(size, size, { fit: "contain", background: BACKGROUND })
    .flatten({ background: BACKGROUND })
    .png({ compressionLevel: 9, palette: true, quality: 80, colours: 48 })
    .toFile(out);
  console.log(`  ${out}  ${size}×${size}  touch icon`);
}

await plain(192, "public/icon-192.png");
await plain(512, "public/icon-512.png");
await maskable(512, "public/icon-maskable-512.png");
await favicon(32, "public/favicon.ico");
await touch(180, "public/apple-icon.png");
console.log("Done. `public/icon.png` was left alone.");
