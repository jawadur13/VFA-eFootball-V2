/**
 * The archive news still says what it was written to say.
 *
 * Two things go wrong with dated historical articles, and both have happened
 * here already:
 *
 * **A piece knows the future.** The easy one to write and the hard one to see.
 * "778 matches across eight seasons" is true today and was nonsense in 2023,
 * when there had been forty. Eighteen of thirty-four pieces had some version
 * of this on the first pass.
 *
 * **A piece loses its date.** Harder to write and harder still to notice. The
 * admin dialog used to null `published_at` whenever an article was saved as a
 * draft, so a back-dated piece taken to draft and published again came back
 * stamped today — Season 1's champions, dated 2026. It also recomputes the
 * slug from the title on every save, which is how the seeder briefly stopped
 * recognising six articles as the ones it had written.
 *
 * So this checks the rows against `lib/archive-news.mjs` — the same source the
 * seeder writes from — rather than against itself. A gate that only knew what
 * was in the database could not have caught either fault.
 *
 *   node scripts/check-archive-news.mjs
 */
import { createClient } from "@supabase/supabase-js";
import { loadEnv, requireEnv } from "./lib/env.mjs";
import { ARTICLES, window, slugOf, publishedAtOf } from "./lib/archive-news.mjs";

loadEnv();
const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY } = requireEnv(
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
);
const db = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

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

const { data: rows, error } = await db
  .from("news")
  .select("title, slug, status, published_at, excerpt, body, cover_url")
  .order("published_at");
if (error) {
  console.error(error.message);
  process.exit(1);
}
const bySlug = new Map(rows.map((r) => [r.slug, r]));

let failed = 0;
let edited = 0;
const report = (article, problems) => {
  failed += 1;
  console.log(`\n  ${article}`);
  for (const p of problems) console.log(`     ! ${p}`);
};

/** A browser posts a textarea back with CRLF, so an edit through the admin
 *  dialog rewrites every line ending. That is not a change to the writing. */
const sameText = (a, b) => String(a).replace(/\r\n/g, "\n") === String(b).replace(/\r\n/g, "\n");

// --- every article is there, unchanged, and dated where it belongs ----------
for (const article of ARTICLES) {
  const slug = slugOf(article.title);
  const row = bySlug.get(slug);
  const problems = new Set();

  if (!row) {
    report(article.title, [`missing — no article with slug "${slug}"`]);
    continue;
  }

  // Postgres hands the timestamp back in its own format, so compare instants.
  const want = publishedAtOf(article);
  if (new Date(row.published_at).getTime() !== new Date(want).getTime())
    problems.add(
      `dated ${String(row.published_at).slice(0, 10)}, should be ${want.slice(0, 10)}`,
    );
  if (row.title !== article.title) problems.add(`title reads "${row.title}"`);

  // Text that has been edited by hand is reported, not failed: rewriting an
  // article in the admin panel is allowed, and the anachronism scan below reads
  // what is actually stored, so a bad edit is still caught on its merits.
  if (!sameText(row.body, article.body)) edited += 1;

  if (problems.size > 0) report(article.title, problems);
}

// --- and nothing any article says could have been known when it was written -
for (const row of rows) {
  const date = row.published_at?.slice(0, 10);
  const season = date ? seasonOf(date) : null;
  const text = `${row.title} ${row.excerpt ?? ""} ${row.body}`;
  const problems = new Set();

  // A draft that has never been published has no date yet, which is fine and is
  // what the admin dialog leaves behind. A *published* article without one is
  // not: the news list orders by it and the article page prints it.
  if (!date && row.status === "published") problems.add("published with no date");

  if (season) {
    for (const match of text.matchAll(/Season (\d+)/g))
      if (Number(match[1]) > season)
        problems.add(`mentions Season ${match[1]}, but is dated in Season ${season}`);

    // Season 8's own pieces are the archive round-up and may count everything
    // that has finished; earlier ones may not.
    if (season < 8)
      for (const figure of WHOLE_ARCHIVE_FIGURES)
        if (text.includes(figure)) problems.add(`whole-archive figure "${figure}"`);
  }

  if (!row.cover_url) problems.add("no cover");
  else if (!row.cover_url.includes(ALLOWED_COVER))
    problems.add("cover is on a host next.config.ts will not load");

  if (problems.size > 0) report(`${date ?? "—"}  ${row.title}`, problems);
}

const published = rows.filter((r) => r.status === "published").length;
console.log(
  `\n${ARTICLES.length} articles expected, ${rows.length} in the database, ` +
    `${failed} problem${failed === 1 ? "" : "s"}.  ` +
    `(${published} published, ${rows.length - published} draft)`,
);
if (edited > 0)
  console.log(`${edited} have text that differs from the source — edited by hand, or stale.`);
// `exitCode` rather than `exit()`: the Supabase client keeps a handle open, and
// tearing the loop down under it trips a libuv assertion on Windows that
// replaces the status with 127 — which would read as a failure on a clean run.
process.exitCode = failed > 0 ? 1 : 0;
