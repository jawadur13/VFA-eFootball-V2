# 08 · Design system

> Part of the VFA documentation. See [00-overview.md](./00-overview.md) for the index.
> The tokens below are the ones in `src/app/globals.css`.
> Defines the visual language. Page structure lives in [06-ui-ux-structure.md](./06-ui-ux-structure.md).

## 1. Purpose
A single source of truth for how the product looks and feels, so UI work stays
consistent and does not drift. Every screen in `06-ui-ux-structure.md` is built
from the tokens and components defined here.

## 2. Brand Direction
- **Personality:** competitive, professional sports league — bold but clean.
- **Tone:** modern eFootball/broadcast feel; strong contrast, confident type, data-first layouts.
- **Inspiration reference:** Premier League / Champions League web tables and match centers (structured, scannable, dark-friendly).

## 3. Color Tokens
The palette is **dark-navy, single theme** (premium esports look — no light theme).
Defined as CSS variables and mapped to Tailwind theme colors.

### Brand
| Token | Role | Hex |
|---|---|---|
| `--brand-primary` | Primary brand / official VFA identity / active nav | `#0D1B3D` |
| `--brand-primary-2` | Secondary navy (gradients, raised nav) | `#152A5A` |
| `--brand-accent-blue` | Interactive accent / links / glow | `#2F8CFF` |
| `--brand-gold` | Trophies, champions, achievements **only** | `#F4C542` |
| `--border-color` | Dividers, table lines | `#294E8D` |
| `--input` | Form-field boundaries | `#3D6BB8` |

### Surfaces
| Token | Role | Hex |
|---|---|---|
| `--bg` | Main page background | `#071325` |
| `--bg-elev` | Card / raised surface | `#0F1F45` |
| `--bg-hover` | Hover surface | `#1A3170` |

### Text
| Token | Role | Hex |
|---|---|---|
| `--fg` | Primary text / headings | `#FFFFFF` |
| `--fg-body` | Body / subheadings | `#D7E3FF` |
| `--fg-muted` | Secondary text | `#A6B7D7` |
| `--fg-subtle` | Muted / captions | `#8497BD` |

### Measured contrast

Not assumed — computed against the WCAG 2.1 formula and recorded here so a
future palette change can be checked rather than eyeballed.

| Token | On `--bg` | On `--bg-elev` |
|---|---|---|
| `--fg` | 18.60 | 16.13 |
| `--fg-body` | 14.46 | 12.53 |
| `--fg-muted` | 9.19 | 7.97 |
| `--fg-subtle` | 6.33 | 5.48 |
| `--brand-accent-blue` | 5.59 | — |

`--fg-subtle` was `#7C8FB5`, which measured 4.96 on the raised surface: AA
with no headroom at all. It was lifted rather than left at the line.

The decorative border measures 2.28, which is fine for a divider but below the
3:1 that WCAG 1.4.11 asks of a boundary that carries meaning — so **`--input`
has its own brighter value** (3.54 on `--bg`, 3.07 on `--bg-elev`) instead of
lightening every card on the site.

### Semantic (result / status)
| Token | Role | Hex |
|---|---|---|
| `--success` | Win / qualified | `#22C55E` |
| `--danger` | Loss / eliminated / destructive | `#EF4444` |
| `--warning` | Draw / warning | `#FBBF24` |
| `--info` | Information | `#3B82F6` |

### Competition accents
Each competition has its own accent token for badges, hub headers, and chips.
| Competition | Token | Hex |
|---|---|---|
| VPL (Premier League) | `--comp-vpl` | `#2F8CFF` (blue) |
| VCL (Champions League) | `--comp-vcl` | `#6D28D9` (purple) |
| VCC (Crown Cup) | `--comp-vcc` | `#E0A82E` (bronze-gold) |
| VSS (Super Shield) | `--comp-vss` | `#14B8A6` (teal) |

- VCC uses a **bronze-gold** (`#E0A82E`), kept distinct from the pure trophy gold `#F4C542` so champion/achievement gold stays reserved (usage rules below).

### Gradients
| Name | Stops |
|---|---|
| Hero background | `#071325 → #152A5A` |
| Card gradient | `#0F1F45 → #152A5A` |
| Primary button | `#2F8CFF → #0F6BFF` (hover `#57A5FF → #2F8CFF`) |
| Gold button | `#F4C542 → #D9A404` |
| Champion | `#FFD54A → #B8860B` |

### Tables & badges
- Header bg `#0B1735` · row bg `#0F1F45` · row hover `#1A3170` · divider `#294E8D`.
- Badges — champion `#F4C542` · qualification `#22C55E` · playoff `#3B82F6` · eliminated `#EF4444`.
- Chart series — blue `#2F8CFF`, gold `#F4C542`, purple `#6D28D9`, green `#22C55E`, red `#EF4444`, orange `#F97316`.

### Usage rules
- **Blue** = official VFA identity; **Gold** = trophies/champions/achievements only (keep it rare for prestige); **Purple** = VCL only.
- **Green** = win/qualified · **Yellow/amber** = draw/warning · **Red** = loss/eliminated.
- **Semantic result colors** are reused across standings, form guides, and match cards.
- Use blue glow **sparingly** to highlight interactive elements; keep backgrounds dark navy.

## 4. Typography
| Use | Choice |
|---|---|
| Display / headings | **Sora** (geometric, confident — SIL OFL, free) |
| Body / UI | **Inter** (readable at small sizes for tables — SIL OFL, free) |
| Numeric / stats | Inter with **tabular figures** (`font-feature-settings: "tnum"`) |

- Type scale: `xs 12 · sm 14 · base 16 · lg 18 · xl 20 · 2xl 24 · 3xl 30 · 4xl 36`.
- Always use **tabular figures** in standings, leaderboards, and scorelines.

## 5. Spacing, Radius, Elevation
- Spacing scale: 4px base (`1=4, 2=8, 3=12, 4=16, 6=24, 8=32, 12=48`).
- Radius: `sm 6 · md 10 · lg 14 · full` (pills/avatars).
- Shadows: subtle 2-level elevation only (cards, popovers). Avoid heavy shadows.

## 6. Core Components (shadcn/ui based)
Each needs defined states: **default, hover, focus-visible, active, disabled, loading**.
- **Buttons:** primary, secondary, ghost, destructive.
- **Inputs / selects / date-time pickers** (for match kickoff & week deadlines).
- **Tables:** standings, results, leaderboards — sticky header, zebra rows, tabular numbers.
- **Match card:** teams, logos, score, agg score, ET/pens, status badge, week label.
- **Bracket node:** knockout tie (two legs, aggregate, winner arrow).
- **Badges/tags:** competition (VPL/VCL/VCC/VSS), status (scheduled/live/played/postponed).
- **Team crest / avatar:** fallback initials when no logo.
- **Tabs, filters, toasts, dialogs, empty states, skeletons.**

## 7. Data-Display Patterns
- **Form guide:** last-5 W/D/L colored pills.
- **Leaderboard row:** rank, player, team crest, metric value; supports per-competition and combined views (see `06`).
- **Standings row:** pos, team, P W D L GF GA GD Pts, plus form.
- **Empty state:** every list (no fixtures, no results yet, no stats) has a defined empty state.

## 8. Iconography & Media
- Icon set: lucide (ships with shadcn/ui).
- Team logos / player photos: served from Supabase Storage; enforce aspect ratio and a crest fallback.
- Image sizing per `06-ui-ux-structure.md`; never ship layout-shifting images (reserve space).

### Asset storage rule
| Asset | Changes at runtime? | Where it lives | Reference |
|---|---|---|---|
| VFA logo | No | Project repo `/public/logos/` | bundled, CDN-served by Vercel |
| 4 tournament logos (VPL/VCL/VCC/VSS) | No | Project repo `/public/logos/` | bundled |
| Team logos | Yes (admin/manager) | Supabase Storage → URL in DB | `teams.logo_url` |
| Player / manager photos | Yes | Supabase Storage → URL in DB | e.g. `players.photo_url` |
| News cover images | Yes | Supabase Storage → URL in DB | `news.cover_url` |

- **Static brand assets** (VFA + tournament logos) are fixed, one-of-each, and version-controlled in the repo — no DB row, no Storage upload.
- **Dynamic media** is uploaded to Supabase Storage; the database stores only the **path/URL string**, never binary. Bucket write policies: admin (all) + manager (own-team logo only).
- Suggested `/public/logos/` filenames (actual): `VFA_logo.png`, `VFA_banner.png`, `VFA_Premier_League_logo.png`, `VFA_Champions_League_logo.png`, `VFA_Crown_Cup_logo.png`, `VFA_Super_Shield_logo.png`.

## 9. Accessibility (visual)
- Maintain WCAG AA contrast for text and UI on the dark theme (verify blue/gold on navy, and muted text tokens).
- Visible `focus-visible` ring on all interactive elements.
- Never encode meaning by color alone (pair result colors with letter/label).
- Full a11y requirements live in [10-non-functional-requirements.md](./10-non-functional-requirements.md).

## 10. Settled

- The muted text tokens were audited — see **Measured contrast** above.
  `--fg-subtle` was lifted; the rest already had headroom.
- Focus rings are applied globally in `globals.css`, not per component,
  because several controls here are plain buttons and links.
- Result colours are always paired with a letter (W / D / L), so nothing is
  encoded by colour alone.

Still open: logo lockup and spacing rules, once brand assets exist.
