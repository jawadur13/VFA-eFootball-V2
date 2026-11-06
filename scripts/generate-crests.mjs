/**
 * Draw a crest for every club and upload it to Supabase Storage.
 *
 * The crests are original geometry — one shield family, each club rendered in
 * its own colours with a distinct device — rather than copies of real badges.
 * Safe to re-run: it overwrites the same object path each time.
 *
 *   node scripts/generate-crests.mjs
 */
import { createClient } from "@supabase/supabase-js";
import { loadEnv, requireEnv, assertSafeTarget } from "./lib/env.mjs";

loadEnv();
assertSafeTarget();
const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY } = requireEnv(
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
);

const db = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

/** One shield outline for the whole league, so the set reads as a family. */
const SHIELD = "M64 5 L114 21 V63 C114 92 92 113 64 123 C36 113 14 92 14 63 V21 Z";

/**
 * @param {object} club
 * @param {string} club.code      three-letter monogram
 * @param {string} club.base      shield fill
 * @param {string} club.accent    device colour
 * @param {string} club.ink       monogram colour
 * @param {string} club.device    inner artwork, drawn inside the shield clip
 */
function crest({ code, base, accent, ink, device }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" role="img" aria-label="${code} crest">
  <defs>
    <clipPath id="s"><path d="${SHIELD}"/></clipPath>
    <linearGradient id="sheen" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff" stop-opacity=".18"/>
      <stop offset="1" stop-color="#000000" stop-opacity=".22"/>
    </linearGradient>
  </defs>
  <path d="${SHIELD}" fill="${base}"/>
  <g clip-path="url(#s)">${device}</g>
  <path d="${SHIELD}" fill="url(#sheen)"/>
  <path d="${SHIELD}" fill="none" stroke="${accent}" stroke-width="5"/>
  <text x="64" y="86" text-anchor="middle" font-family="Verdana, DejaVu Sans, sans-serif"
        font-size="30" font-weight="bold" fill="${ink}" letter-spacing="1">${code}</text>
</svg>`;
}

const CRESTS = {
  "manchester-city": crest({
    code: "MCI", base: "#6CABDD", accent: "#ffffff", ink: "#0b2f5c",
    // three bars sweeping across the top
    device: `<g fill="#ffffff" opacity=".85">
      <rect x="14" y="24" width="100" height="7"/>
      <rect x="14" y="36" width="100" height="7"/>
      <rect x="14" y="48" width="100" height="7"/>
    </g>`,
  }),
  "real-madrid": crest({
    code: "RMA", base: "#f5f5f5", accent: "#123a72", ink: "#123a72",
    // a simple three-point crown
    device: `<path d="M40 46 L52 30 L64 44 L76 30 L88 46 L88 56 L40 56 Z" fill="#d4af37"/>
      <rect x="40" y="58" width="48" height="6" fill="#123a72"/>`,
  }),
  "fc-barcelona": crest({
    code: "BAR", base: "#004D98", accent: "#EDBB00", ink: "#ffffff",
    // blaugrana halves with a gold sash
    device: `<rect x="64" y="0" width="64" height="128" fill="#A50044"/>
      <rect x="14" y="30" width="100" height="8" fill="#EDBB00"/>`,
  }),
  "bayern-munich": crest({
    code: "BAY", base: "#DC052D", accent: "#ffffff", ink: "#ffffff",
    // bavarian-style lozenge
    device: `<path d="M64 18 L92 42 L64 66 L36 42 Z" fill="#ffffff"/>
      <path d="M64 26 L84 42 L64 58 L44 42 Z" fill="#0066B2"/>`,
  }),
  liverpool: crest({
    code: "LIV", base: "#C8102E", accent: "#F6EB61", ink: "#ffffff",
    // banner across the shield
    device: `<path d="M14 34 H114 V48 H14 Z" fill="#00B2A9"/>
      <path d="M64 16 L74 32 H54 Z" fill="#F6EB61"/>`,
  }),
  "inter-milan": crest({
    code: "INT", base: "#0068A8", accent: "#d4af37", ink: "#ffffff",
    // blue and black stripes
    device: `<g fill="#0b0b0b">
      <rect x="26" y="0" width="14" height="128"/>
      <rect x="57" y="0" width="14" height="128"/>
      <rect x="88" y="0" width="14" height="128"/>
    </g>`,
  }),
  "paris-saint-germain": crest({
    code: "PSG", base: "#0B2F5C", accent: "#ffffff", ink: "#ffffff",
    // central red band, white edged
    device: `<rect x="52" y="0" width="24" height="128" fill="#ffffff"/>
      <rect x="56" y="0" width="16" height="128" fill="#DA291C"/>`,
  }),
  juventus: crest({
    code: "JUV", base: "#ffffff", accent: "#0b0b0b", ink: "#0b0b0b",
    // black and white stripes
    device: `<g fill="#0b0b0b">
      <rect x="14" y="0" width="16" height="128"/>
      <rect x="46" y="0" width="16" height="128"/>
      <rect x="78" y="0" width="16" height="128"/>
      <rect x="110" y="0" width="16" height="128"/>
    </g>`,
  }),
};

async function main() {
  const { data: teams, error } = await db.from("teams").select("id, name, slug");
  if (error) throw new Error(error.message);

  for (const team of teams ?? []) {
    const svg = CRESTS[team.slug];
    if (!svg) {
      console.log(`  skip ${team.name} — no crest defined for "${team.slug}"`);
      continue;
    }

    const path = `teams/${team.id}/crest.svg`;
    const { error: uploadError } = await db.storage
      .from("media")
      .upload(path, new Blob([svg], { type: "image/svg+xml" }), {
        contentType: "image/svg+xml",
        upsert: true,
      });
    if (uploadError) throw new Error(`upload ${team.name}: ${uploadError.message}`);

    const { data: pub } = db.storage.from("media").getPublicUrl(path);
    const { error: updateError } = await db
      .from("teams")
      .update({ logo_url: pub.publicUrl })
      .eq("id", team.id);
    if (updateError) throw new Error(`link ${team.name}: ${updateError.message}`);

    console.log(`  ${team.name.padEnd(22)} ${pub.publicUrl}`);
  }

  console.log("\nCrests uploaded and linked.");
}

main().catch((error) => {
  console.error("\nFailed:", error.message);
  process.exitCode = 1;
});
