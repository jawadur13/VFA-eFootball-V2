/**
 * No article may know the future.
 *
 * The archive news is dated across eight seasons, and the easy mistake — the
 * one made on the first pass, in eighteen of thirty-four pieces — is to write
 * a Season 1 report using figures from Season 8. "778 matches across eight
 * seasons" is true today and was nonsense in 2023, when there had been forty.
 *
 * This is the gate for that. It works out which season each article's date
 * falls in and fails on anything the piece could not have known:
 *
 *   - a mention of a season later than its own
 *   - a figure from the whole archive in a piece dated before the archive
 *     reached it
 *   - a cover on a host `next.config.ts` will not load, which renders as
 *     nothing at all rather than as an error
 *
 * It reads the published rows, not the seeder, so it catches an edit made by
 * hand in `/admin/news` as readily as a bad line in the script.
 *
 *   node scripts/check-archive-news.mjs
 */
import { createClient } from "@supabase/supabase-js";
import { loadEnv, requireEnv } from "./lib/env.mjs";

loadEnv();
const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY } = requireEnv(
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
);
const db = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// The same calendar the seeder lays out, so the two cannot drift apart.
const SEASON_8_START = "2026-06-02";
const SEASON_DAYS = 135;
const BREAK_DAYS = 10;
const day = 86400000;
const iso = (d) => new Date(d).toISOString().slice(0, 10);

const window = new Map();
{
  let end = new Date(SEASON_8_START).getTime() - BREAK_DAYS * day;
  window.set(8, { start: SEASON_8_START, end: "2026-09-04" });
  for (let n = 7; n >= 1; n--) {
    const start = end - SEASON_DAYS * day;
    window.set(n, { start: iso(start), end: iso(end) });
    end = start - BREAK_DAYS * day;
  }
}

const seasonOf = (date) => {
  for (const [n, w] of window) if (date >= w.start && date <= w.end) return n;
  return null;
};

/**
 * Figures that are only true once Season 8's results are counted.
 *
 * Deliberately literal. A cleverer check would try to parse every number and
 * decide whether it was reachable by that date, and would be wrong in ways
 * nobody could see; a list of the exact strings that went wrong before is
 * blunt, but when it fires it is right.
 */
const WHOLE_ARCHIVE_FIGURES = [
  "778",
  "3,059",
  "3059",
  "eight seasons",
  "89 matches",
  "154 matches",
  "348 goals",
  "137 matches",
];

/** The only host `next.config.ts` will load an image from. */
const ALLOWED_COVER = ".supabase.co/storage/v1/object/public/";

const { data: articles, error } = await db
  .from("news")
  .select("title, slug, status, published_at, excerpt, body, cover_url")
  .order("published_at");
if (error) {
  console.error(error.message);
  process.exit(1);
}

let failed = 0;

for (const article of articles) {
  const date = article.published_at?.slice(0, 10);
  const season = date ? seasonOf(date) : null;
  const text = `${article.title} ${article.excerpt ?? ""} ${article.body}`;
  const problems = new Set();

  if (!date) problems.add("no date");

  if (season) {
    for (const match of text.matchAll(/Season (\d+)/g)) {
      if (Number(match[1]) > season)
        problems.add(`mentions Season ${match[1]}, but is dated in Season ${season}`);
    }
    // Season 8's own pieces are the archive round-up and may count everything
    // that has finished; earlier ones may not.
    if (season < 8)
      for (const figure of WHOLE_ARCHIVE_FIGURES)
        if (text.includes(figure)) problems.add(`whole-archive figure "${figure}"`);
  }

  if (!article.cover_url) problems.add("no cover");
  else if (!article.cover_url.includes(ALLOWED_COVER))
    problems.add("cover is on a host next.config.ts will not load");

  if (problems.size > 0) {
    failed += 1;
    console.log(`\n  ${date ?? "—"}  ${article.title}`);
    for (const p of problems) console.log(`     ! ${p}`);
  }
}

console.log(
  `\n${articles.length} articles checked, ${failed} with problems.` +
    `  (${articles.filter((a) => a.status === "published").length} published,` +
    ` ${articles.filter((a) => a.status === "draft").length} draft)`,
);
// `exitCode` rather than `exit()`: the Supabase client keeps a handle open, and
// tearing the loop down under it trips a libuv assertion on Windows that
// replaces the status with 127 — which would read as a failure on a clean run.
process.exitCode = failed > 0 ? 1 : 0;
