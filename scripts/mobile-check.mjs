#!/usr/bin/env node
/**
 * What a phone actually gets, measured in a real browser.
 *
 * `responsive-check.mjs` reads the rendered HTML and reports *candidates* — it
 * says so itself: "it cannot lay anything out". This lays it out. It drives the
 * Chrome already installed on the machine over the DevTools Protocol, at a
 * phone's viewport, and measures the boxes.
 *
 * The two are complements, not rivals. The static one catches a hazard on a
 * page whose data happens not to trigger it today; this one catches what only
 * a layout engine knows — a table that pushes the page sideways, a drawer whose
 * contents cannot be reached, a button too small to hit.
 *
 * **What it checks**
 *
 *   · horizontal overflow — the page scrolling sideways, and which elements
 *     are sticking out. This is the one that ruins a phone, and the only one
 *     reported as a failure.
 *   · tap targets under 40px, reported as a count. Apple asks for 44 and
 *     Google for 48; an icon button at 36 is a judgement, not a defect, so it
 *     is a note.
 *   · the admin drawer: that it opens, and that its navigation scrolls to the
 *     last link. It did neither once, and nothing else here would have seen it.
 *
 * **What it cannot check.** Anything needing a second finger, a real network,
 * or an eye: contrast, whether a tap does the right thing, how it feels.
 *
 * No package is installed for this. Chrome is already here, Node has a
 * WebSocket client, and the alternative was 170MB of browser for one script.
 *
 *   node scripts/mobile-check.mjs
 *   node scripts/mobile-check.mjs --base https://vfa-efootball.pro.bd
 *   node scripts/mobile-check.mjs --width 360 --height 740
 */
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadEnv } from "./lib/env.mjs";
import { signInCookie } from "./lib/session.mjs";

loadEnv();

const arg = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 ? fallback : process.argv[at + 1];
};

const BASE = (arg("base", process.env.SMOKE_BASE_URL ?? "http://localhost:3001")).replace(
  /\/$/,
  "",
);
/** A small modern phone. Narrower than most, which is the point. */
const WIDTH = Number(arg("width", 390));
const HEIGHT = Number(arg("height", 844));
const PORT = Number(arg("port", 9333));

const CHROME = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "/usr/bin/google-chrome",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].find((path) => existsSync(path));

if (!CHROME) {
  console.error("No Chrome found. This drives the installed browser rather than");
  console.error("downloading one; edit the CHROME list if yours is elsewhere.");
  process.exit(1);
}

const PUBLIC_ROUTES = [
  "/",
  "/news",
  "/competitions",
  "/matchday",
  "/fixtures",
  "/schedule",
  "/results",
  "/standings",
  "/teams",
  "/players",
  "/managers",
  "/stats",
  "/honours",
  "/records",
  "/seasons",
  "/rules",
  "/login",
  "/search?q=man",
];

const ADMIN_ROUTES = [
  "/admin",
  "/admin/teams",
  "/admin/players",
  "/admin/managers",
  "/admin/competitions",
  "/admin/matches",
  "/admin/gameweeks",
  "/admin/stats",
  "/admin/standings",
  "/admin/news",
  "/admin/seasons",
  "/admin/admins",
  "/admin/chat",
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// --- the browser -------------------------------------------------------------
const profile = mkdtempSync(join(tmpdir(), "vfa-mobile-"));
const chrome = spawn(CHROME, [
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${profile}`,
  "--headless=new",
  "--disable-gpu",
  "--no-first-run",
  "--no-default-browser-check",
  "about:blank",
]);

let target;
for (let i = 0; i < 80 && !target; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    target = list.find((t) => t.type === "page");
  } catch {}
  if (!target) await sleep(250);
}
if (!target) {
  chrome.kill();
  rmSync(profile, { recursive: true, force: true });
  console.error("Chrome did not start.");
  process.exit(1);
}

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve) => (ws.onopen = resolve));

let nextId = 0;
const pending = new Map();
ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    pending.get(message.id)(message);
    pending.delete(message.id);
  }
};
const send = (method, params = {}) =>
  new Promise((resolve) => {
    const id = ++nextId;
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expression) =>
  (
    await send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    })
  ).result?.result?.value;

await send("Page.enable");
await send("Network.enable");
await send("Emulation.setDeviceMetricsOverride", {
  width: WIDTH,
  height: HEIGHT,
  deviceScaleFactor: 2,
  mobile: true,
});

const cookie = await signInCookie({
  url: process.env.NEXT_PUBLIC_SUPABASE_URL,
  key: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_PASSWORD,
});
if (cookie) {
  const { hostname } = new URL(BASE);
  for (const pair of cookie.split("; ")) {
    const eq = pair.indexOf("=");
    await send("Network.setCookie", {
      name: pair.slice(0, eq),
      value: pair.slice(eq + 1),
      domain: hostname,
      path: "/",
    });
  }
}

/**
 * Run in the page. Returns the overflow and the elements causing it.
 *
 * An element is only blamed when it sticks out *and* no ancestor scrolls — a
 * wide table inside `overflow-x: auto` is a design, not a defect, and blaming
 * it is how a checker like this becomes noise nobody reads.
 */
const MEASURE = `(() => {
  const doc = document.documentElement;
  const width = doc.clientWidth;
  const overflow = Math.round(doc.scrollWidth - width);

  const scrolls = (el) => {
    for (let p = el.parentElement; p && p !== doc; p = p.parentElement) {
      const o = getComputedStyle(p).overflowX;
      if (o === "auto" || o === "scroll" || o === "hidden") return true;
    }
    return false;
  };

  const culprits = [];
  if (overflow > 1) {
    for (const el of document.body.querySelectorAll("*")) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.right <= width + 1) continue;
      if (scrolls(el)) continue;
      culprits.push({
        el,
        tag: el.tagName.toLowerCase(),
        cls: (el.className && typeof el.className === "string" ? el.className : "").slice(0, 70),
        right: Math.round(r.right),
        width: Math.round(r.width),
        text: (el.textContent || "").trim().slice(0, 40),
      });
    }
  }
  /*
    The innermost offenders. Every ancestor of a too-wide element is also too
    wide, and blaming <main> tells you nothing you can act on — the thing worth
    naming is the deepest box that still sticks out, because that is the one
    with the width on it.
  */
  const innermost = culprits
    .filter((c) => !culprits.some((o) => o !== c && c.el.contains(o.el)))
    .map(({ el, ...rest }) => rest);

  let small = 0;
  for (const el of document.querySelectorAll("a[href], button, [role=button], input, select")) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (getComputedStyle(el).display === "contents") continue;
    if (r.height < 40 || r.width < 40) small += 1;
  }

  return JSON.stringify({
    width,
    overflow,
    culprits: innermost.slice(0, 4),
    smallTargets: small,
    title: document.title,
  });
})()`;

/**
 * Wait for the page asked for to be the page in front of us, and then for it to
 * stop changing.
 *
 * The URL check is not paperwork. `Page.navigate` returns before the new
 * document exists, so polling starts against the old one — or against
 * `about:blank`, which is `readyState: "complete"` with a stable width. That
 * reported thirty blank pages as thirty pages with no horizontal overflow,
 * which is true and worthless.
 *
 * Settles on the width, because the width is what is being measured. Height was
 * the obvious thing to watch and the wrong one: a live countdown reflows the
 * page every second, so nothing ever looked stable and every route waited out
 * the whole limit.
 */
async function settle(path, limitMs = 15000) {
  const started = Date.now();
  let last = -1;
  let stable = 0;
  while (Date.now() - started < limitMs) {
    const shape = await evaluate(
      `(() => {
        const here = location.pathname + location.search;
        if (here !== ${JSON.stringify(path)}) return "";
        if (document.readyState !== "complete") return "";
        if (document.body.childElementCount === 0) return "";
        /*
          The element count, not just the width. The app shell is stable the
          moment it arrives — same width, same four children — while the page
          itself is still streaming into a Suspense boundary below it. Counting
          every node is what actually changes as that content lands.
        */
        return document.documentElement.scrollWidth + ":" + document.querySelectorAll("*").length;
      })()`,
    );
    /*
      Three samples, and never before 1.5 seconds. The shell arrives stable —
      same width, same handful of nodes — and sits there for a beat while the
      page streams in below it, so two quick samples in a row agreeing means
      nothing. The floor on the node count is the same guard from the other
      side: an app shell is a few dozen elements, a page is hundreds.
    */
    const enough = shape && Number(shape.split(":")[1]) > 40;
    if (enough && shape === last) {
      if (++stable >= 3 && Date.now() - started > 1500) return true;
    } else stable = 0;
    last = shape;
    await sleep(300);
  }
  return false;
}

/** Poll for something a client component only renders once it has hydrated. */
async function waitFor(expression, limitMs = 8000) {
  const started = Date.now();
  while (Date.now() - started < limitMs) {
    if (await evaluate(expression)) return true;
    await sleep(250);
  }
  return false;
}

async function visit(path) {
  await send("Page.navigate", { url: BASE + path });
  const ready = await settle(path);
  const raw = await evaluate(MEASURE);
  try {
    const parsed = JSON.parse(raw);
    // A blank page has no overflow. Say so rather than passing it.
    if (ready) return parsed;
    /*
      Signed in, /login sends you to your own area — that is the proxy doing its
      job, not a broken page. Measure wherever it landed instead of failing it.
    */
    if (path === "/login" && cookie) {
      const landed = await evaluate(`location.pathname`);
      if (landed !== "/login") {
        const again = await settle(landed);
        const raw2 = await evaluate(MEASURE);
        try {
          const parsed2 = JSON.parse(raw2);
          if (again) return { ...parsed2, redirectedTo: landed };
        } catch {}
      }
    }
    // Say where it actually ended up: "never finished rendering" is what a
    // redirect to /login looks like from here, and the two want different fixes.
    const where = await evaluate(`location.pathname + location.search`);
    return {
      error:
        where === path
          ? "never finished rendering"
          : `ended up at ${where}`,
    };
  } catch {
    return { error: raw ?? "no result" };
  }
}

// --- run ---------------------------------------------------------------------
console.log(`${WIDTH}×${HEIGHT}, real Chrome, against ${BASE}`);
console.log(cookie ? "signed in — admin routes included\n" : "not signed in — public routes only\n");

let failures = 0;
let notes = 0;
const only = arg("only", null);
const routes = only
  ? [only]
  : [...PUBLIC_ROUTES, ...(cookie ? ADMIN_ROUTES : [])];

for (const path of routes) {
  const result = await visit(path);
  if (result.error) {
    console.log(`FAIL  ${path.padEnd(30)} ${result.error}`);
    failures += 1;
    continue;
  }

  // DEBUG_MOBILE=1 prints what was measured, for when a route looks too clean.
  if (process.env.DEBUG_MOBILE) console.log("      ", JSON.stringify(result));
  const bits = [];
  if (result.redirectedTo) bits.push(`signed in, so redirects to ${result.redirectedTo}`);
  if (result.smallTargets > 0) bits.push(`${result.smallTargets} tap targets under 40px`);

  if (result.overflow > 1) {
    failures += 1;
    console.log(`FAIL  ${path.padEnd(30)} scrolls ${result.overflow}px sideways`);
    for (const c of result.culprits) {
      console.log(`        · <${c.tag}> ${c.width}px wide, right edge ${c.right}`);
      if (c.cls) console.log(`          class="${c.cls}"`);
      if (c.text) console.log(`          "${c.text}"`);
    }
  } else {
    console.log(`OK    ${path.padEnd(30)} ${bits.join(", ")}`);
  }
  if (bits.length > 0) notes += 1;
}

// --- the drawer --------------------------------------------------------------
if (cookie) {
  await send("Page.navigate", { url: `${BASE}/admin` });
  await settle("/admin");
  // The hamburger is a client component; it exists only after hydration.
  await waitFor(`!!document.querySelector('button[aria-label="Open menu"]')`);
  const drawer = JSON.parse(
    (await evaluate(`(() => {
      const open = document.querySelector('button[aria-label="Open menu"]');
      if (!open) return JSON.stringify({ ok: false, why: "no hamburger button" });
      open.click();
      return new Promise((done) => setTimeout(() => {
        const close = document.querySelector('[aria-label="Close menu"]');
        if (!close) return done(JSON.stringify({ ok: false, why: "drawer did not open" }));
        const panel = close.parentElement.parentElement;
        const scroller = panel.querySelector(".overflow-y-auto");
        const links = [...panel.querySelectorAll("a")];
        const last = links[links.length - 1];
        if (scroller) scroller.scrollTop = 99999;
        const r = last?.getBoundingClientRect();
        done(JSON.stringify({
          ok: !!last && r.bottom <= window.innerHeight + 1 && r.top >= -1,
          links: links.length,
          scrolls: scroller ? scroller.scrollHeight > scroller.clientHeight : false,
          lastLink: last?.textContent.trim(),
        }));
      }, 600));
    })()`)) ?? '{"ok":false,"why":"no result"}',
  );

  if (drawer.ok) {
    console.log(
      `\nOK    admin drawer                  ${drawer.links} links, ` +
        `${drawer.scrolls ? "scrolls" : "fits without scrolling"}, ` +
        `"${drawer.lastLink}" reachable`,
    );
  } else {
    failures += 1;
    console.log(`\nFAIL  admin drawer                  ${drawer.why ?? "last link unreachable"}`);
  }
}

console.log(
  `\n${routes.length} routes at ${WIDTH}px. ` +
    `${failures === 0 ? "Nothing scrolls sideways." : `${failures} FAILED.`}` +
    (notes > 0 ? `  ${notes} carry small tap targets — a note, not a defect.` : ""),
);

ws.close();
chrome.kill();
await sleep(400);
try {
  rmSync(profile, { recursive: true, force: true });
} catch {}
process.exitCode = failures === 0 ? 0 : 1;
