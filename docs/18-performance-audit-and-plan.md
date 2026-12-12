# Performance audit and plan, 6 Dec 2026

The owner's list of 26 speed techniques, checked against this site: what is already in place, what is missing, and what is worth doing. Measured on the live site from Bangladesh, on a phone-sized screen, on 6 Dec 2026.

## CPU first (9 Dec 2026)
On 8 Dec Vercel paused every project on the owner's Hobby team until 7 Jan 2027. The team used 4 h 52 min of Fluid Active CPU against 4 h allowed in 30 days, and this site used 2 h 51 min of it, about 5–6 minutes a day. The aim is under 2 minutes a day. The speed plan further down stays, but CPU work goes first.

What uses the CPU:
- **Pages built on every view.** 19 public pages read the URL filters (`searchParams`) at the top, so `next build` lists them as partially prerendered (`◐`): the frame comes from the CDN and the rest is rendered by a function on each view. Locally that costs 70–200 ms of CPU a view, against about 0 for a static page. Match pages outside the current season are rendered on every view too (about 57 ms).
- **The proxy.** Next 16 runs `src/proxy.ts` on the Node.js runtime, and Vercel runs it before its cache, billed as Fluid compute. It matched every path, so every page view, prefetch and crawler request started a function, even for a page served from the CDN.
- **Crawlers.** The sitemap listed 1,557 detail pages, and crawlers revisit them after each result makes them stale.

Not a cause: waiting on the database. Vercel bills Active CPU only while code runs, not while it waits on I/O, so moving the functions next to the database (phase 1 below) helps speed and memory, not CPU. The chatbot (no messages in 30 days) and the daily keep-alive cron are negligible.

Found on the way: the four share-image routes (`opengraph-image`) fail since 16 Nov, because `src/lib/og-frame.tsx` reads `public/icon.png`, which commit 773c8ec removed. Link previews have no image. They are also rendered on every request, so fixing them must cache them.

Order of work, one pull request each:
1. **Proxy only where a session is needed:** `/admin`, `/dashboard` and `/login`, and no prefetches.
2. **Crawlers off**, at the owner's request: `robots.txt` disallows everything except link-preview bots, the sitemap is gone, and every page says `noindex, nofollow`. The site leaves Google's results; shared links keep their previews. (The owner's Hobby plan has no firewall rules to block bots that ignore `robots.txt`.)
3. **Static public pages:** the default view of each list page is prerendered, and filters run in the browser, so a view is served by the CDN alone. Matchday, standings, fixtures, results, stats, players and the club page first.
4. **Share images:** fixed and cached.
5. **Only if Vercel's numbers still call for it after 7 Jan:** cache tags per season, so a result does not make the archive stale.

The speed phases below follow once the CPU work is done.

## What we measured
| Page | HTML arrives | First paint |
|---|---|---|
| Home `/` | 0.2 s | 0.7 s |
| A competition page | 0.4 s | 0.7 s |
| `/matchday` | 1.0 s | 1.4 s |
| `/teams/ravenix` | 1.6 s | 1.9 s |
| `/players`, `/matches/[id]` | 1.8 s | 2.1 s |
| `/fixtures` | 1.9 s | 2.5 s |
| `/stats` | 2.2 s | 2.4 s |
| `/rules` | 2.6 s | 2.9 s |
| `/standings` | 3.4 s | 3.8 s |

The home and competition pages are built ahead of time and come from Vercel's edge, which is why they are fast. The others are built on every visit.

## The causes, biggest first
1. **The server is far from the database.** Pages are built in Washington (`iad1`, seen in the `x-vercel-id` header), while the database is in Seoul (`ap-northeast-2`). Every query crosses the Pacific, about 180 ms each way, and a page makes several. Visitors are near Mumbai (`bom1`), so their requests also travel to the US first.
2. **Most pages are built on every visit.** They read the URL filters (`searchParams`) at the top, so nothing below the header can be prepared ahead. Next's `"use cache"` does not help much here: on a serverless host its memory is usually gone by the next request (Next docs, `use cache` → "Runtime caching considerations").
3. **Club crests are large and never cached.** The 11 Season 09 crests weigh 1.2 MB together (38–210 KB each) but are shown at 20–96 px. Supabase Storage serves them with `cache-control: private, no-cache`, so they are not kept by its CDN or by the browser. The Next image optimiser is off (`images.unoptimized`), because Vercel's free plan stopped serving it with 402 errors in August.
4. **Every page loads the Supabase client and opens a live connection.** The header's auction badge (`useOpenAuction`) imports the Supabase browser client (64 KB compressed, 241 KB to parse), queries `auctions` and opens a Realtime channel on every page, for every visitor. The auction is over. The hook is mounted up to four times per page, each with its own query and channel. The Realtime listener is also the busiest statement in the database's statistics.

Not a cause: the database itself. Its largest table has under 1,000 rows and queries take milliseconds.

## The 26 points
✅ already in place · ⚠️ partly · ❌ missing · — not relevant here

| # | Technique | State | What we found | Do it? |
|---|---|---|---|---|
| 1 | Skeleton loading | ✅ | 40 `loading.tsx` files across public, admin and dashboard pages | Small gaps only |
| 2 | Images as WebP/AVIF | ❌ | Crests are 512–960 px PNG/JPEG, up to 210 KB; optimiser off | **Yes, phase 3** |
| 3 | Prevent duplicate API calls | ⚠️ | Server reads are deduplicated by `"use cache"`. In the browser, the auction hook runs the same query up to 4 times per page | **Yes, phase 2** |
| 4 | Debounce search | ✅ | Search boxes wait 300 ms (`SearchInput`) | No |
| 5 | Static files on a CDN | ⚠️ | Vercel's edge serves `_next/static` and `/public`. Supabase images skip its CDN (`no-cache`) | Phase 3 |
| 6 | Slow tasks to a queue (Redis/BullMQ) | — | No slow background work; the chatbot streams | No |
| 7 | N+1 queries | ✅ | Joins through PostgREST selects; tables are tiny | No |
| 8 | Brotli/Gzip | ✅ | Pages are sent with `content-encoding: br` | No |
| 9 | Hot data in Redis | — | Moving the server next to the database does the same job without another service | No |
| 10 | Remove unused packages | ✅ | 17 runtime packages; `@dnd-kit` only loads on admin pages | No |
| 11 | Timeouts on API calls | ❌ | Server calls to Supabase have no timeout; a stuck call holds the page until the function times out | Yes, phase 5 |
| 12 | Update the UI before the server replies | — | Public pages only read. Admin forms show a pending state | No |
| 13 | Lazy-load images and heavy assets | ✅ | Crests use `next/image` (lazy by default); the chat panel is a dynamic import | No |
| 14 | Independent requests in parallel | ✅ | Pages use `Promise.all` for their reads | No |
| 15 | Database indexes | ✅ | Tables are small; 39 foreign keys have no index, none of them on a hot path | Not now |
| 16 | Trace slow requests (OpenTelemetry) | ❌ | No tracing or real-user metrics | Optional, phase 6 |
| 17 | Server near the database | ❌ | Washington ↔ Seoul, see cause 1 | **Yes, phase 1** |
| 18 | SSR and build-time rendering | ⚠️ | Home and competition pages are prerendered. List pages (standings, fixtures, stats, players, rules, matchday) are built per visit | **Yes, phase 4** |
| 19 | Third-party scripts after load | ✅ | None. Fonts are self-hosted | No |
| 20 | Split JS by page | ⚠️ | Next splits per route, but the Supabase client sits in the shared code of every page | Phase 2 |
| 21 | Virtualise long lists | ⚠️ | Lists are paged (40–50 rows). `/rules` renders all 967 rules at once | Phase 5, with `content-visibility` |
| 22 | Database connection pooling | ✅ | The site talks to Supabase over HTTP, and Supabase pools the connections | No |
| 23 | Avoid needless re-renders | ⚠️ | React Compiler is off. Public pages are mostly server-rendered, so there is little to gain | Not now |
| 24 | Browser caching | ⚠️ | `_next/static` is cached for a year. `/logos`, `/icons` and `/sponsors` are checked again on every visit, and Supabase images are not cached | Phases 3 and 5 |
| 25 | Load balancing | — | Vercel scales the functions | No |
| 26 | Self-host fonts, limit weights | ⚠️ | `next/font` self-hosts Inter, Sora and Hind Siliguri. One weight of the Bangla font (39 KB) downloads on every page, only for the header's "বাংলা" button | Phase 5 |

## The plan
Each phase is its own pull request on `dev`, checked on the live site before the next one starts.

### Phase 1: run the site next to the database
Set the function region to Seoul (`icn1`) in `vercel.json`. A query then takes about 2 ms instead of about 180 ms, and visitors in Bangladesh reach Seoul faster than Washington.
- **Owner:** approve the merge. A Vercel free-plan project can run in one region of its choice; if Vercel refuses the file setting, the same switch is in Vercel → Settings → Functions.
- **Check:** `x-vercel-id` reads `bom1::icn1`, and the page timings above are taken again.

### Phase 2: no Supabase client on public pages
The header learns the auction's status from the server, as cached data that an admin's auction actions expire. The browser client and its Realtime channel load only while an auction is open (setup, live or paused), and the hook shares one query and one channel however many times it is mounted.
- **Gain:** 64 KB less JavaScript (241 KB less to parse) on every page, no live connection, and no extra queries.
- **Owner:** approve the merge.

### Phase 3: small crests, cached for good (done 9 Dec)
Each club crest has a small WebP copy (192 px, enough for the largest 96 px badge on a sharp screen) beside the original. It has a file name made from its content and a one-year `Cache-Control`. The original stays for large views and the share cards. Player photos are unused and news covers are larger images, so they are not included.
- **Result:** the 31 crests went from 3.6 MB to 435 KB. A Season 09 crest is now 4–13 KB instead of 38–211 KB, and later visits load it from the phone.
- **How it works:**
  - `teams.logo_thumb_url` holds the copy (migration 0059).
  - The public layout passes the site a map from each crest to its copy (`getCrestThumbs`, tag `teams`).
  - A badge of 96 px or less loads the copy, and the original if the copy fails.
- **After a crest changes:** the database clears that club's copy, so the badge falls back to the new original. To make the new copy, run `node scripts/team-logo-thumbs.mjs --apply --production`, then `node scripts/refresh-cache.mjs teams`. `--dry` makes the copies without writing anything.

### Player photos (tools ready 12 Dec)
By 12 Dec, all 309 players at a club have a photo. Five were supplied by the owner, who holds the licence: Reijnders, Ekitiké, Kolo Muani, Mokhtar Dahari and Riccardo Ferri. They have no entry in `photo-credits.json`. Images go straight from Storage to the visitor, so what is stored is what they download. Both ways of adding a photo therefore save a 256 px square WebP, cropped from the top. A real photo comes out around 10 KB, so all 533 players need well under 10 MB.
- **One player:** upload it on the player's form in the admin panel. The browser crops and shrinks it first (`src/lib/photo-resize.ts`), so files up to 20 MB are fine.
- **Many players:**
  1. Put the pictures in one folder, each named after its player, such as `Ousmane Dembélé.jpg`. Accents, capitals and dashes do not matter.
  2. Check with `node scripts/player-photos.mjs <folder> --dry`. It lists names that match no player, and writes nothing.
  3. Add them with `node scripts/player-photos.mjs <folder> --apply --production`, then `node scripts/refresh-cache.mjs players`.
- **Replacing:** the script only fills in players with no photo. `--replace` also swaps photos the script itself added, never one uploaded by hand. One photo can always be replaced from the admin panel.
- **Rights:** use pictures VFA may publish. The site is public and has sponsors. `src/lib/photo-credits.json` records the author, licence and source of each one, and `/photo-credits` shows them. A photo under CC BY or CC BY-SA must have its credit live first: put a `sources.json` in the folder, run `--dry --credits`, commit and deploy, then `--apply`.

### Phase 4: pages that open instantly
After phases 1–2, time the list pages again. For the ones still slow, prerender their usual view: read the URL filters inside a `<Suspense>` boundary, or filter small lists in the browser, so the page and its default data come from the edge like the home page does. Candidates in order: `/standings`, `/matchday`, `/fixtures`, `/stats`, `/players`, `/rules`.
- **Owner:** approve each merge.

### Phase 5: smaller fixes
- **Caching:** `/logos`, `/icons` and `/sponsors` cached for a week (`stale-while-revalidate`), so return visits make no requests for them.
- **Rules page:** `content-visibility: auto` on rule sections, so the phone only lays out what is on screen.
- **Timeouts:** an 8-second timeout on server calls to Supabase, so a stuck call shows the error page instead of hanging.
- **Bangla font:** the "বাংলা" button uses the phone's own Bangla font, so Hind Siliguri (39 KB) downloads only when a page is read in Bangla.

### Phase 6 (optional): real-user measurements
Vercel Speed Insights reports load times from real visitors' phones. It needs the owner to turn it on in the Vercel dashboard. Its free allowance is limited.

### Not planned
Redis, a job queue, load balancing, OpenTelemetry tracing, extra database indexes and the React Compiler. On this site they would add moving parts without a visible gain. Revisit if traffic grows by an order of magnitude.

## Expected result
Estimates, to be measured after each phase:
- **List pages:** from 1–3.5 s to about 0.5 s after phase 1, and close to the home page's 0.2 s for the pages done in phase 4.
- **First visit:** about 1.2 MB less in images and 64 KB less JavaScript.
- **Return visits:** images and logos come from the phone's cache.
