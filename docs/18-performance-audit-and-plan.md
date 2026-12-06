# Performance audit and plan, 6 Dec 2026

The owner's list of 26 speed techniques, checked against this site: what is already in place, what is missing, and what is worth doing. Measured on the live site from Bangladesh, on a phone-sized screen, on 6 Dec 2026.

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

### Phase 3: small crests, cached for good
For every crest, player photo and news image, keep a small WebP copy (192 px, enough for the largest 96 px badge on a sharp screen) beside the original, with a new file name for each upload and `cache-control: max-age=31536000, immutable`. New uploads get one made in the admin's browser before upload, so the server needs nothing new. The original stays for the share images.
- **Gain:** about 1.2 MB of crests becomes roughly 60–100 KB, and later visits load them from the phone.
- **Owner:** approve a migration (a new column for the small copy) and a script that uploads the copies to Storage. Nothing existing is changed or deleted.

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
