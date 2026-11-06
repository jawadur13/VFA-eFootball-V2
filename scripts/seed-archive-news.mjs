/**
 * Write the archive news into the database.
 *
 * What the articles say, and when each is dated, lives in
 * `lib/archive-news.mjs` — shared with `check-archive-news.mjs`, which reads
 * the rows back and checks they still match. This file is only the writing.
 *
 * Covers are composed from VFA's own logos and crests rather than sourced from
 * the web: `next.config.ts` allows images from Supabase storage and nowhere
 * else, so an external link renders as nothing at all, and eFootball artwork
 * and press photographs are not ours to publish.
 *
 * New articles are written as **drafts**. `--update` rewrites articles that are
 * already there and deliberately does not touch whether they are published.
 *
 *   node scripts/seed-archive-news.mjs --dry
 *   node scripts/seed-archive-news.mjs
 *   node scripts/seed-archive-news.mjs --update
 *   node scripts/seed-archive-news.mjs --update --only=destroyers,ginger-fc
 */
import { createClient } from "@supabase/supabase-js";
import { loadEnv, requireEnv, assertSafeTarget } from "./lib/env.mjs";
import { drawCover } from "./lib/news-cover.mjs";
import { ARTICLES, window, slugOf, publishedAtOf, kickerOf } from "./lib/archive-news.mjs";

loadEnv();
assertSafeTarget({ readOnly: ["--dry"] });
const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY } = requireEnv(
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
);
const db = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const dry = process.argv.includes("--dry");
const update = process.argv.includes("--update");
/** `--only=<text>[,<text>...]` narrows the run to articles whose slug contains
 *  one of them, so a correction to a few does not rewrite and re-upload fifty
 *  other covers. */
const only = process.argv
  .find((a) => a.startsWith("--only="))
  ?.slice(7)
  .toLowerCase()
  .split(",")
  .filter(Boolean);

// --- write -------------------------------------------------------------------
const { data: teams } = await db.from("teams").select("name, logo_url");
const crestOf = new Map((teams ?? []).map((t) => [t.name, t.logo_url]));

async function crestBuffer(name) {
  const url = crestOf.get(name);
  if (!url) return null;
  const res = await fetch(url);
  if (!res.ok) return null;
  return Buffer.from(await res.arrayBuffer());
}

/** Draw the cover, put it in the public bucket, hand back its URL. */
async function coverUrl(article, slug) {
  const crests = [];
  for (const name of article.crests ?? []) {
    const buffer = await crestBuffer(name);
    if (buffer) crests.push(buffer);
  }
  const image = await drawCover({
    kicker: kickerOf(article),
    headline: article.title,
    badge: article.badge,
    crests,
  });
  const path = `news/${slug}.jpg`;
  const { error } = await db.storage
    .from("media")
    .upload(path, image, { contentType: "image/jpeg", upsert: true });
  if (error) throw new Error(`cover: ${error.message}`);
  return db.storage.from("media").getPublicUrl(path).data.publicUrl;
}

const { data: existing } = await db.from("news").select("id, slug, status");
const bySlug = new Map((existing ?? []).map((n) => [n.slug, n]));

let written = 0;
let revised = 0;
let skipped = 0;

for (const a of ARTICLES) {
  const slug = slugOf(a.title);
  if (only && !only.some((want) => slug.includes(want))) continue;
  const publishedAt = publishedAtOf(a);
  // A retitled piece is the same piece. Its slug is derived from its title, so
  // a rename moves it; set `wasSlug` on the article to the slug it had, and
  // this finds it rather than writing a second copy.
  const row = bySlug.get(slug) ?? (a.wasSlug ? bySlug.get(a.wasSlug) : undefined);

  if (row && !update) {
    console.log(`  skip     ${slug} — already there (--update to rewrite)`);
    skipped += 1;
    continue;
  }

  if (dry) {
    console.log(
      `  ${row ? "revise" : "write "}   ${publishedAt.slice(0, 10)}  [${a.badge}]  ${a.title}`,
    );
    if (row) revised += 1;
    else written += 1;
    continue;
  }

  const fields = {
    title: a.title,
    slug,
    excerpt: a.excerpt,
    body: a.body,
    cover_url: await coverUrl(a, slug),
    published_at: publishedAt,
  };

  if (row) {
    // `status` is deliberately absent: whether a piece is published is the
    // admin's decision, not this script's.
    const { error } = await db.from("news").update(fields).eq("id", row.id);
    if (error) {
      console.log(`  FAIL     ${slug}: ${error.message}`);
      continue;
    }
    console.log(
      `  revised  ${publishedAt.slice(0, 10)}  [${a.badge}]  ${a.title}  (${row.status})`,
    );
    revised += 1;
    continue;
  }

  const { error } = await db.from("news").insert({ ...fields, status: "draft" });
  if (error) {
    console.log(`  FAIL     ${slug}: ${error.message}`);
    continue;
  }
  console.log(`  wrote    ${publishedAt.slice(0, 10)}  [${a.badge}]  ${a.title}`);
  written += 1;
}

console.log("");
console.log("Season windows used:");
for (const n of [...window.keys()].sort((a, b) => a - b)) {
  const w = window.get(n);
  console.log(`  Season 0${n}  ${w.start} → ${w.end}${n === 8 ? "  (real)" : ""}`);
}
console.log("");
console.log(
  `${written} ${dry ? "would be written" : "written"}, ` +
    `${revised} ${dry ? "would be revised" : "revised"}, ${skipped} left alone.`,
);
