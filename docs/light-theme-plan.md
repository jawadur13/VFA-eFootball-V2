# Light theme — plan

Status: **plan only. Nothing here is built yet.** Written 2026-11-22, the day of the
Season 09 auction. No step below starts until the auction is finished and
confirmed. During the auction no theme code is merged to `main`.

## 1 · What we are making

- A light theme for the website, the installed app, the manager dashboard and
  admin.
- A choice of **System · Light · Dark**, remembered per device.
- **The default stays Dark.** Nobody's site changes unless they pick Light, or
  pick System on a light-mode phone. The current look is the brand, and a
  surprise switch on the first day would read as a bug.
- After a few weeks without complaints, we can decide whether the default
  becomes System. That is a one-line change.

## 2 · Why this is cheap here, and where it is not

The redesign already put every colour on a token. `src/app/globals.css` has one
`:root` block (62 `--*` colours) that everything reads: Tailwind classes
(`bg-bg-elev`, `text-fg-muted`, …), the shadcn layer (`--background`,
`--primary`, …) and the auction screens.

**A light theme is mostly a second set of values for the same names.** We do not
restyle the components.

These do not cascade, and each needs its own handling:

| Where | What | Count |
|---|---|---|
| `features/auction/components/Simulator.tsx` | `bg-[#0b1735]`, `bg-[#0f1f45]` (table colours typed in by hand) | 2 |
| `features/auction/components/Hero.tsx`, `ui.tsx` | `rgb(5 13 26 / …)` gradients (the page colour, typed in) and the blue grid lines | 4 |
| admin sticky table columns | `shadow-[…rgba(0,0,0,.4)]` | 4 |
| `app/layout.tsx` `themeColor`, `app/manifest.ts` | `#050d1a` | 3 |
| `@custom-variant dark` in globals.css | matches **always** today, so the 11 shadcn `dark:` classes are always on | 1 rule |
| `text-gold` (65 uses), `accent-blue` (106 uses) | the colours stay, but the values must change in light (see §4) | via tokens |
| Images: logos, crests, sponsor marks | drawn for a dark page | audit |
| OpenGraph images (`opengraph-image.tsx` ×4) | always dark, which is correct; **left alone** | 0 |

## 3 · How the switch works

1. **The attribute.** `<html data-theme="light">` or `<html data-theme="dark">`.
   The light values live in one `:root[data-theme="light"] { … }` block,
   directly under the dark one, with the same names. It also sets
   `color-scheme: light`, so form controls and scrollbars follow.
2. **No flash.** The pages are cached and static, so the server cannot know a
   visitor's choice. A cookie would split the cache and push Vercel's ISR
   writes back up (see the #25 fix).
   - A tiny inline script in `<head>` reads `localStorage["vfa-theme"]` and
     `prefers-color-scheme`, then sets `data-theme` **before first paint**.
   - It sits in the same place, and works the same way, as the existing
     `RestoringScript` and install-prompt scripts.
   - The CSP already allows inline scripts (`'unsafe-inline'`, still
     Report-Only), so nothing new is needed there.
   - If the script fails, the page stays dark, as it is today.
3. **The store.** `src/lib/theme.ts` plus `use-theme.ts` are built exactly like
   `lang.ts`/`use-lang.ts` (`useSyncExternalStore`, `storage` event across
   tabs). "System" also listens to `matchMedia("(prefers-color-scheme: light)")`
   changes.
4. **The `dark:` variant.** It becomes
   `@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *))`.
   The shadcn `dark:` classes then switch off in light, which is what they were
   written for.
5. **The browser bar.** `themeColor` changes from one value to the pair
   `[{ media: "(prefers-color-scheme: light)", color: … }, { media: "(prefers-color-scheme: dark)", color: "#050d1a" }]`.
   The store also rewrites `<meta name="theme-color">` when someone picks
   Light or Dark by hand.
   - The manifest's `theme_color` and `background_color` (the app's splash
     screen) stay navy. The manifest cannot follow a theme, and a navy splash
     is the brand.

## 4 · The light palette (first draft; every value is checked by the script)

Principles:

- **Surfaces invert the ramp.** In dark, a card is lighter than the page. In
  light, the page is a cool grey and cards are white, raised by a soft shadow
  rather than a stronger line.
- **Keep the hues, move the lightness.** Blue stays VFA blue and gold stays
  gold, but text versions get darker until they pass on white.
- **Gold is two colours now.** Gold as a *fill* (buttons, the auction badge)
  stays `#f4c542` with dark text on it. Gold as *text* on white fails badly
  (about 1.6:1), so light gets a separate deep-gold text value.

| Token | Dark (today) | Light (draft) | Note |
|---|---|---|---|
| `--bg` | `#050d1a` | `#f3f6fb` | page |
| `--bg-elev` | `#132443` | `#ffffff` | card |
| `--bg-raised` | `#20365c` | `#ffffff` + `--shadow-2` | dialog, menu |
| `--bg-hover` | `#233961` | `#e8eef8` | |
| `--fg` | `#ffffff` | `#0a1630` | headings |
| `--fg-body` | `#d7e3ff` | `#1c2a47` | |
| `--fg-muted` | `#b3c2de` | `#4a5b7c` | |
| `--fg-subtle` | `#98add4` | `#5f6f8f` | must hold 4.5 on `--bg` |
| `--border-color` | `#2a4570` | `#d5deec` | |
| `--input` | `#5389dc` | `#7d8fb0` | 3:1 boundary |
| `--brand-accent-blue` | `#5aa5ff` | `#1a5fd0` | links and the primary button |
| `--primary-foreground` | `var(--bg)` | `#ffffff` | text on the blue button |
| `--brand-gold` (fill) | `#f4c542` | `#f4c542` | unchanged |
| gold as text (new token `--gold-text`) | `#f4c542` | `#8a6300` | `text-gold` points here |
| `--danger` (text) | `#ff8a8a` | `#c42b2b` | |
| `--success` | `#22c55e` | `#15803d` | |
| `--warning` | `#fbbf24` | `#a16207` | |
| `--info` | `#7ab4ff` | `#1d4ed8` | |
| `--comp-vpl / vcl / vcc / vss` | bright | `#1a5fd0 / #6d28d9 / #9a6a00 / #0f766e` | competition chips |
| `--badge-*-fg` | lightened | darkened to hold 4.5 on the 15% tint | |
| `--table-header / row / row-hover` | navy | `#e9eff8 / #ffffff / #eef3fb` | |
| `--shadow-1/2/3` | black 28–40% | `rgb(15 30 60 / .08–.14)` | softer on light |

**Fixed for both themes: the "brand moments".** These stay navy in Light too,
on purpose, because they are the identity and their artwork is drawn for navy:

- the Cashly and store sponsor tiles (`--cashly-*`, `--store-*`);
- the home hero band and the auction hero;
- **the live auction screen** (`.auction-scope`), described next.

The live auction screen stays dark-only in the first release.

- It is the busiest, most time-pressured page, used on the auction night and
  streamed. It is the last place to test a new palette under load.
- `.auction-scope` re-declares the dark values, so it stays dark whatever the
  page around it is.
- It gets a light version later, as its own step (§6, phase 5).

## 5 · Images

- **VFA logo, competition logos** (`public/logos/*.webp`). Check each on white.
  Any with white lettering gets a light variant, or sits on a small navy plate.
- **Club crests.** Most are full-colour badges and will be fine. Generated or
  retired crests drawn light-on-transparent need a plate. The `Crest`
  component can add the plate only in light, so there is one place to fix.
- **Sponsor marks.** They sit on their own navy tiles, so no change.
- **App icons.** No change. The OS draws them, not the theme.

## 6 · Phases (each is its own PR to `dev`, then `dev → main` by the owner)

1. **Groundwork, no visible change** (about 2 h).
   - `theme.ts` store and its tests.
   - The head script, which sets `data-theme="dark"` for everyone.
   - The `dark:` variant fix.
   - The 15 hardcoded colours replaced with tokens; `--gold-text` added and
     equal to gold in dark.
   - The site must look **identical**: screenshot diff against `main` on 10
     key pages.
2. **The light palette, hidden** (about 3–4 h).
   - The `[data-theme="light"]` block.
   - `contrast-check.mjs` extended to measure **both** themes and fail on any
     pair under AA.
   - A test that every colour token in dark has a light value.
   - No toggle yet. Reachable only with `?theme=light` on preview deploys, for
     review.
3. **Page sweep** (about 3–4 h).
   - Screenshots in Light of every public page, the app tabs, the dashboard
     and the main admin screens, at 375 px and 1440 px (`responsive-check.mjs`
     already does the widths).
   - Fix what looks wrong, mostly crests, charts and sticky table shadows.
   - Owner reviews the preview.
4. **The switch** (about 1–2 h).
   - **Website:** a sun/moon button in the header next to the বাংলা toggle;
     tap to cycle, long-press or menu for System.
   - **App:** "Appearance: System · Light · Dark" on the More screen.
   - **Dashboard and admin:** the same control in their header menus.
   - Bangla labels go in `labels-i18n.ts`.
   - The default stays Dark. Merge, then verify live with a no-flash check
     (load with Light remembered and screenshot the first paint).
5. **Later, optional.**
   - Light for the live auction screen.
   - Default becomes System.

Total: about **10–12 hours** of work over 2–3 sittings.

## 7 · How we make sure nothing breaks

- **No theme merge on an auction or matchday.** Phases 1–4 land on quiet days.
- **Phase 1 is a no-op by design**, proven by screenshot diff. If anything
  moves, it does not ship.
- **Light is opt-in.** Dark users, which is everyone until they choose, run the
  same colours as today.
- **Off-switch.** `THEME_TOGGLE_ON` in one config file (like `STORE_ON`) hides
  the control and forces Dark, without a revert.
- **Contrast is measured, not eyeballed.** The same script that holds the dark
  theme to AA today holds the light one.
- No database, cache or API changes. This is CSS, one head script and one small
  control.

## 8 · Decisions already made (change any of them before phase 1)

- Default **Dark**. System and Light are opt-in.
- The live auction screen and the sponsor and hero bands stay navy in Light.
- Choice remembered per device (localStorage), not per account. No login is
  needed and no database is involved.
- OpenGraph share images and the app splash stay dark.
