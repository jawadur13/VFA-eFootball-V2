#!/usr/bin/env node
/**
 * What a phone actually gets, measured in a real browser.
 *
 * `responsive-check.mjs` reads the rendered HTML and reports *candidates* — it
 * says so itself: "it cannot lay anything out". This lays it out. It drives the
 * Chrome already installed on the machine over the DevTools Protocol, at real
 * viewports, and measures the boxes.
 *
 * **What it checks**, per route and per viewport:
 *
 *   · page overflow — documentElement.scrollWidth beyond the viewport.
 *   · elements wider than the viewport with no scrolling/clipping ancestor
 *     (innermost offenders only), even when the page itself hides the overflow.
 *   · clipped tab lists — a [role=tablist] that scrolls and whose first tab
 *     starts left of the list, so it can never be reached.
 *   · table header cells that start at or past the viewport's right edge
 *     (columns the reader has to discover by scrolling), named by their text.
 *   · visible inputs, textareas and selects under 16px (iOS zooms on focus).
 *   · tap targets under 44px (button, a[href], [role=tab]) — judged only where
 *     the pointer is coarse (emulated: touch emulation on for phones/tablets).
 *   · the number of <h1> (must be exactly one), console errors, failed requests.
 *
 * Dynamic routes (a team, a player, an article...) are found by reading the
 * first matching link off the list pages. Admin and dashboard routes are
 * visited only when ADMIN_EMAIL and ADMIN_PASSWORD are set.
 *
 * Exits non-zero when any visited route fails.
 *
 *   node scripts/mobile-check.mjs                      one phone, 390×844
 *   node scripts/mobile-check.mjs --sweep              all ten viewports
 *   node scripts/mobile-check.mjs --viewports 320x640,1280x800
 *   node scripts/mobile-check.mjs --only /teams        one route
 *   node scripts/mobile-check.mjs --base https://vfa-efootball.pro.bd
 *   node scripts/mobile-check.mjs --jobs 4 --json out.json
 *
 * No package is installed for this. Chrome is already here and Node has a
 * WebSocket client.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadEnv } from "./lib/env.mjs";
import { assertOurApp } from "./lib/base-url.mjs";
import { signInCookie } from "./lib/session.mjs";
import {
  ADMIN_ROUTES,
  PUBLIC_ROUTES,
  discoverAdmin,
  discoverPublic,
} from "./lib/routes.mjs";

loadEnv();

const arg = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 ? fallback : process.argv[at + 1];
};
const flag = (name) => process.argv.includes(`--${name}`);

const BASE = (arg("base", process.env.SMOKE_BASE_URL ?? "http://localhost:3001")).replace(
  /\/$/,
  "",
);
const PORT = Number(arg("port", 9333));
const JOBS = Number(arg("jobs", 4));

/** The ten viewports of the sweep. */
const SWEEP = [
  [320, 640],
  [375, 812],
  [414, 896],
  [768, 1024],
  [1024, 768],
  [1280, 800],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
  [844, 390],
];

const parseViewports = (text) =>
  text.split(",").map((v) => v.trim().split("x").map(Number));

const VIEWPORTS = flag("sweep")
  ? SWEEP
  : arg("viewports", null)
    ? parseViewports(arg("viewports"))
    : [[Number(arg("width", 390)), Number(arg("height", 844))]];

/** Fingers, not mice: phones, tablets and a phone on its side. */
const isCoarse = (w, h) => w <= 768 || h <= 500;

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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// --- preflight ------------------------------------------------------------------
// Fail in seconds, not after 25s per visit: is anything answering, and is it us?
try {
  await fetch(BASE, { signal: AbortSignal.timeout(8000), redirect: "follow" });
} catch (error) {
  console.error(
    `
Nothing is answering at ${BASE} (${error.message}).
` +
      `Start the dev server, or point --base / SMOKE_BASE_URL at where it runs.
`,
  );
  process.exit(1);
}
await assertOurApp(BASE);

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
], { stdio: "ignore" });

// Never leave a headless Chrome behind, however this script ends.
const killChrome = () => {
  try {
    chrome.kill();
  } catch {}
};
process.on("exit", killChrome);
process.on("unhandledRejection", (error) => {
  console.error(error);
  killChrome();
  process.exit(1);
});
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    killChrome();
    process.exit(130);
  });
}

async function cleanup() {
  try {
    chrome.kill();
  } catch {}
  await sleep(400);
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {}
}

let version;
for (let i = 0; i < 80 && !version; i++) {
  try {
    version = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
  } catch {}
  if (!version) await sleep(250);
}
if (!version) {
  await cleanup();
  console.error("Chrome did not start.");
  process.exit(1);
}

// One browser connection; every tab is a flat session on it.
const ws = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((resolve) => (ws.onopen = resolve));

let nextId = 0;
const pending = new Map();
const listeners = new Map(); // sessionId -> handler(method, params)
ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    pending.get(message.id)(message);
    pending.delete(message.id);
  } else if (message.method) {
    listeners.get(message.sessionId ?? "")?.(message.method, message.params);
  }
};
/** A command that gets no answer in 30s resolves empty rather than hanging the run. */
const send = (method, params = {}, sessionId) =>
  new Promise((resolve) => {
    const id = ++nextId;
    const timer = setTimeout(() => {
      pending.delete(id);
      resolve({ error: { message: `${method} timed out` } });
    }, 30000);
    pending.set(id, (message) => {
      clearTimeout(timer);
      resolve(message);
    });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });

/** A tab, with the events it saw since `reset()`. */
async function openTab() {
  const created = (await send("Target.createTarget", { url: "about:blank", newWindow: true })).result;
  const attached = created
    ? (await send("Target.attachToTarget", { targetId: created.targetId, flatten: true })).result
    : null;
  if (!attached) throw new Error("could not open a browser tab");
  const { sessionId } = attached;
  const tab = {
    sessionId,
    consoleErrors: [],
    failedRequests: [],
    documentStatus: null,
    documentUrl: null,
    send: (method, params) => send(method, params, sessionId),
    async evaluate(expression) {
      return (
        await send(
          "Runtime.evaluate",
          { expression, returnByValue: true, awaitPromise: true },
          sessionId,
        )
      ).result?.result?.value;
    },
    reset() {
      tab.consoleErrors = [];
      tab.failedRequests = [];
      tab.documentStatus = null;
    },
  };
  const requests = new Map();
  listeners.set(sessionId, (method, p) => {
    if (method === "Runtime.exceptionThrown") {
      tab.consoleErrors.push(
        (p.exceptionDetails?.exception?.description ?? p.exceptionDetails?.text ?? "exception")
          .split("\n")[0]
          .slice(0, 160),
      );
    } else if (method === "Runtime.consoleAPICalled" && p.type === "error") {
      tab.consoleErrors.push(
        p.args
          .map((a) => a.value ?? a.description ?? "")
          .join(" ")
          .split("\n")[0]
          .slice(0, 160),
      );
    } else if (method === "Network.requestWillBeSent") {
      requests.set(p.requestId, p.request.url);
    } else if (method === "Network.responseReceived") {
      if (p.type === "Document" && p.response.url === tab.documentUrl) {
        tab.documentStatus = p.response.status;
      } else if (p.response.status >= 400) {
        tab.failedRequests.push(`${p.response.status} ${shortUrl(p.response.url)}`);
      }
    } else if (method === "Network.loadingFailed") {
      if (p.errorText === "net::ERR_ABORTED" || p.canceled) return;
      tab.failedRequests.push(`${p.errorText} ${shortUrl(requests.get(p.requestId) ?? "")}`);
    }
  });
  await tab.send("Page.enable");
  await tab.send("Network.enable");
  await tab.send("Runtime.enable");
  return tab;
}

const shortUrl = (url) => {
  try {
    const u = new URL(url);
    return (u.pathname + u.search).slice(0, 90);
  } catch {
    return url.slice(0, 90);
  }
};

/**
 * Run in the page. Everything it measures is in CSS pixels of the viewport it
 * runs at.
 */
const MEASURE = `(() => {
  const doc = document.documentElement;
  const vw = window.innerWidth;
  const overflow = Math.round(doc.scrollWidth - vw);
  const clips = (o) => o === "auto" || o === "scroll" || o === "hidden" || o === "clip";
  const text = (el) => (el.textContent || "").trim().replace(/\\s+/g, " ").slice(0, 40);
  const shown = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return null;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none" || cs.display === "contents") return null;
    return r;
  };

  // Wider than the viewport, nothing above it scrolls. <body>/<html> do not
  // count: clipping the whole page is hiding the problem, not solving it.
  const clippedAbove = (el) => {
    for (let p = el.parentElement; p && p !== document.body && p !== doc; p = p.parentElement) {
      if (clips(getComputedStyle(p).overflowX)) return true;
    }
    return false;
  };
  const wide = [];
  for (const el of document.body.querySelectorAll("*")) {
    const r = shown(el);
    if (!r || r.right <= vw + 1 || r.left >= vw) continue;
    if (r.width <= 1 || r.height <= 1) continue;
    if (clippedAbove(el)) continue;
    wide.push({ el, tag: el.tagName.toLowerCase(), width: Math.round(r.width), right: Math.round(r.right),
      cls: (typeof el.className === "string" ? el.className : "").slice(0, 70), text: text(el) });
  }
  const wideInner = wide
    .filter((c) => !wide.some((o) => o !== c && c.el.contains(o.el)))
    .map(({ el, ...rest }) => rest);

  const clippedTabs = [];
  for (const list of document.querySelectorAll("[role=tablist]")) {
    if (!shown(list)) continue;
    const first = list.firstElementChild;
    if (!first) continue;
    const lr = list.getBoundingClientRect();
    const fr = first.getBoundingClientRect();
    if (list.scrollWidth > list.clientWidth && fr.left < lr.left - 1) {
      clippedTabs.push({ hidden: Math.round(lr.left - fr.left), first: text(first) });
    }
  }

  const offscreenColumns = [];
  for (const th of document.querySelectorAll("th, [role=columnheader]")) {
    const r = shown(th);
    if (!r) continue;
    if (r.left >= vw - 1) offscreenColumns.push(text(th) || "(blank)");
  }

  const smallInputs = [];
  for (const el of document.querySelectorAll("input, textarea, select")) {
    if (el.tagName === "INPUT" && /^(hidden|checkbox|radio|range|color|file|submit|button|image|reset)$/.test(el.type)) continue;
    if (!shown(el)) continue;
    const size = parseFloat(getComputedStyle(el).fontSize);
    if (size < 16) smallInputs.push((el.getAttribute("name") || el.getAttribute("aria-label") || el.tagName.toLowerCase()) + " " + size + "px");
  }

  // Every visible field needs a name a screen reader can announce.
  const unnamed = [];
  for (const el of document.querySelectorAll("input, select, textarea, [role=combobox]")) {
    if (el.tagName === "INPUT" && /^(hidden|submit|button|image|reset)$/.test(el.type)) continue;
    if (!shown(el)) continue;
    const named =
      el.getAttribute("aria-label")?.trim() ||
      el.getAttribute("aria-labelledby") ||
      el.getAttribute("title")?.trim() ||
      (el.labels && el.labels.length > 0 && [...el.labels].some((l) => l.textContent.trim()));
    if (!named) unnamed.push(el.getAttribute("name") || el.id || el.tagName.toLowerCase());
  }

  const small = [];
  for (const el of document.querySelectorAll("button, a[href], [role=tab]")) {
    const r = shown(el);
    if (!r) continue;
    // A link inside a sentence is exempt from target size, as in WCAG 2.2.
    if (el.tagName === "A" && getComputedStyle(el).display === "inline") continue;
    if (r.height < 44 || r.width < 44) {
      small.push(Math.round(r.width) + "x" + Math.round(r.height) + " " + (text(el) || el.getAttribute("aria-label") || el.tagName.toLowerCase()).slice(0, 24));
    }
  }

  return JSON.stringify({
    vw,
    overflow,
    wide: wideInner.slice(0, 3),
    wideCount: wideInner.length,
    clippedTabs,
    offscreenColumns,
    smallInputs,
    unnamed,
    smallTargets: small.length,
    smallSample: small.slice(0, 3),
    h1: document.querySelectorAll("h1").length,
    coarse: matchMedia("(pointer: coarse)").matches,
    title: document.title,
  });
})()`;

/**
 * Wait for the document we asked for (not the one we were on), then for it to
 * stop changing. Settles on width and node count: the app shell arrives stable
 * and the page streams into it below, so the node count is what moves.
 */
async function settle(tab, limitMs = 25000) {
  const started = Date.now();
  let last = "";
  let stable = 0;
  while (Date.now() - started < limitMs) {
    const shape = await tab.evaluate(
      `(() => {
        if (window.__sweepMarker) return "";
        if (location.href === "about:blank") return "";
        if (document.readyState !== "complete") return "";
        if (!document.body || document.body.childElementCount === 0) return "";
        return document.documentElement.scrollWidth + ":" + document.querySelectorAll("*").length;
      })()`,
    );
    const enough = shape && Number(shape.split(":")[1]) > 40;
    if (enough && shape === last) {
      if (++stable >= 2 && Date.now() - started > 700) return true;
    } else stable = 0;
    last = shape ?? "";
    await sleep(200);
  }
  return false;
}

async function visit(tab, path, [width, height]) {
  const coarse = isCoarse(width, height);
  await tab.send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: coarse ? 2 : 1,
    mobile: coarse,
  });
  await tab.send("Emulation.setTouchEmulationEnabled", { enabled: coarse, maxTouchPoints: 1 });
  await tab.send("Emulation.setEmitTouchEventsForMouse", {
    enabled: coarse,
    configuration: "mobile",
  });

  await tab.evaluate("window.__sweepMarker = 1");
  tab.reset();
  tab.documentUrl = BASE + path;
  await tab.send("Page.navigate", { url: BASE + path });
  const ready = await settle(tab);
  const landed = await tab.evaluate("location.pathname + location.search");
  if (!ready) return { error: `never finished rendering (at ${landed})` };

  let measured;
  try {
    measured = JSON.parse(await tab.evaluate(MEASURE));
  } catch {
    return { error: "no measurement" };
  }
  return {
    ...measured,
    landed,
    status: tab.documentStatus,
    consoleErrors: [...new Set(tab.consoleErrors)],
    failedRequests: [...new Set(tab.failedRequests)],
  };
}

/** The problems in one measurement, as short phrases. Empty means it passed. */
function problems(r) {
  if (r.error) return [r.error];
  const coarse = r.coarse;
  const out = [];
  if (r.status && r.status !== 200) out.push(`HTTP ${r.status}`);
  if (r.overflow > 1) out.push(`page scrolls ${r.overflow}px sideways`);
  if (r.wideCount > 0) {
    const w = r.wide[0];
    out.push(
      `${r.wideCount} element(s) wider than the viewport, unclipped (e.g. <${w.tag}> ${w.width}px` +
        `${w.cls ? ` "${w.cls.slice(0, 40)}"` : ""})`,
    );
  }
  for (const t of r.clippedTabs) out.push(`tab list clips first tab "${t.first}" by ${t.hidden}px`);
  if (r.offscreenColumns.length > 0) {
    out.push(`columns start off-screen: ${r.offscreenColumns.slice(0, 8).join(", ")}`);
  }
  if (r.unnamed.length > 0) {
    out.push(`${r.unnamed.length} field(s) with no accessible name: ${r.unnamed.slice(0, 3).join(", ")}`);
  }
  if (coarse && r.smallInputs.length > 0) {
    out.push(`input under 16px: ${r.smallInputs.slice(0, 3).join(", ")}`);
  }
  if (coarse && r.smallTargets > 0) {
    out.push(`${r.smallTargets} tap target(s) under 44px (e.g. ${r.smallSample.join("; ")})`);
  }
  if (r.h1 !== 1) out.push(`${r.h1} h1`);
  for (const e of r.consoleErrors.slice(0, 2)) out.push(`console error: ${e}`);
  for (const f of r.failedRequests.slice(0, 2)) out.push(`failed request: ${f}`);
  return out;
}

// --- routes -------------------------------------------------------------------
const cookie = await signInCookie({
  url: process.env.NEXT_PUBLIC_SUPABASE_URL,
  key: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_PASSWORD,
});

const only = arg("only", null);
let routes;
if (only) {
  routes = [only.startsWith("/") ? only : `/${only}`];
} else {
  routes = [...PUBLIC_ROUTES, ...(await discoverPublic(BASE))];
  if (cookie) routes.push(...ADMIN_ROUTES, ...(await discoverAdmin(BASE, cookie)));
}

console.log(
  `${VIEWPORTS.map(([w, h]) => `${w}×${h}`).join(" ")} — real Chrome, ${routes.length} routes, against ${BASE}`,
);
console.log(
  cookie
    ? "signed in — admin and dashboard routes included\n"
    : "not signed in — admin and dashboard routes skipped (set ADMIN_EMAIL and ADMIN_PASSWORD)\n",
);

// --- run ---------------------------------------------------------------------
const tabs = [];
for (let i = 0; i < Math.max(1, JOBS); i++) tabs.push(await openTab());

if (cookie) {
  const { hostname } = new URL(BASE);
  for (const pair of cookie.split("; ")) {
    const eq = pair.indexOf("=");
    await tabs[0].send("Network.setCookie", {
      name: pair.slice(0, eq),
      value: pair.slice(eq + 1),
      domain: hostname,
      path: "/",
    });
  }
}

const queue = [];
for (const viewport of VIEWPORTS) for (const path of routes) queue.push({ viewport, path });

const results = [];
let warnedCoarse = false;
const started = Date.now();
await Promise.all(
  tabs.map(async (tab) => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const r = await visit(tab, job.path, job.viewport);
      if (!r.error && r.coarse !== isCoarse(...job.viewport) && !warnedCoarse) {
        warnedCoarse = true;
        console.log(
          `WARNING: touch emulation did not take effect at ${job.viewport.join("x")} ` +
            `(pointer: coarse is ${r.coarse}, expected ${!r.coarse}); input and tap-target checks follow the measured value.`,
        );
      }
      results.push({ ...job, r, issues: problems(r) });
    }
  }),
);

// --- report --------------------------------------------------------------------
const order = (a, b) =>
  VIEWPORTS.findIndex((v) => v === a.viewport) - VIEWPORTS.findIndex((v) => v === b.viewport) ||
  routes.indexOf(a.path) - routes.indexOf(b.path);
results.sort(order);

let failing = 0;
const byCheck = new Map();
const failedRoutes = new Set();
const tally = (key) => byCheck.set(key, (byCheck.get(key) ?? 0) + 1);
const classify = (issue) =>
  issue.startsWith("HTTP") ? "http status"
    : issue.startsWith("page scrolls") ? "page overflow"
    : issue.includes("wider than the viewport") ? "element wider than viewport"
    : issue.startsWith("tab list") ? "clipped tab list"
    : issue.startsWith("columns start") ? "columns off-screen"
    : issue.startsWith("input under") ? "input under 16px"
    : issue.includes("no accessible name") ? "field without a name"
    : issue.includes("tap target") ? "tap targets under 44px"
    : issue.endsWith(" h1") ? "h1 count"
    : issue.startsWith("console") ? "console error"
    : issue.startsWith("failed request") ? "failed request"
    : "other";

let currentViewport = null;
for (const { viewport, path, r, issues } of results) {
  const label = `${viewport[0]}×${viewport[1]}${isCoarse(...viewport) ? " (touch)" : ""}`;
  if (viewport !== currentViewport) {
    currentViewport = viewport;
    console.log(`\n== ${label}`);
  }
  if (r.landed && r.landed !== path) {
    if (process.env.DEBUG_MOBILE) console.log(`  ${path} redirected to ${r.landed}`);
  }
  if (issues.length === 0) continue;
  failing += 1;
  failedRoutes.add(path);
  console.log(`FAIL ${path}`);
  for (const issue of issues) {
    console.log(`       ${issue}`);
    tally(classify(issue));
  }
}

// --- the drawer (admin only, phone width) ---------------------------------------
let drawerFailed = false;
if (cookie && !only) {
  const tab = tabs[0];
  await tab.send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true,
  });
  await tab.evaluate("window.__sweepMarker = 1");
  await tab.send("Page.navigate", { url: `${BASE}/admin` });
  await settle(tab);
  for (let i = 0; i < 32; i++) {
    if (await tab.evaluate(`!!document.querySelector('button[aria-label="Open menu"]')`)) break;
    await sleep(250);
  }
  const drawer = JSON.parse(
    (await tab.evaluate(`(() => {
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
          lastLink: last?.textContent.trim(),
        }));
      }, 600));
    })()`)) ?? '{"ok":false,"why":"no result"}',
  );
  if (drawer.ok) {
    console.log(`\nOK   admin drawer: ${drawer.links} links, "${drawer.lastLink}" reachable`);
  } else {
    drawerFailed = true;
    console.log(`\nFAIL admin drawer: ${drawer.why ?? "last link unreachable"}`);
  }
}

// --- summary ---------------------------------------------------------------------
console.log("\n== summary");
const perViewport = VIEWPORTS.map((v) => {
  const rows = results.filter((x) => x.viewport === v);
  return `${v[0]}×${v[1]}: ${rows.filter((x) => x.issues.length > 0).length}/${rows.length}`;
});
console.log(`failing route-visits per viewport  ${perViewport.join("  ")}`);
for (const [check, count] of [...byCheck].sort((a, b) => b[1] - a[1])) {
  console.log(`  ${String(count).padStart(4)}  ${check}`);
}
console.log(
  `${results.length} visits (${routes.length} routes × ${VIEWPORTS.length} viewports) in ` +
    `${Math.round((Date.now() - started) / 1000)}s; ${failing} failing, ` +
    `${failedRoutes.size} distinct routes affected.`,
);
console.log(failing === 0 && !drawerFailed ? "PASS" : "FAIL");

const jsonOut = arg("json", null);
if (jsonOut) {
  writeFileSync(
    jsonOut,
    JSON.stringify(results.map(({ viewport, path, issues }) => ({ viewport, path, issues })), null, 1),
  );
}

ws.close();
await cleanup();
process.exitCode = failing === 0 && !drawerFailed ? 0 : 1;
