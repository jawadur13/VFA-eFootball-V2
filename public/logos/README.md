# Official Brand Logos

Static, version-controlled brand assets. These are **not** in the database or
Supabase Storage — they ship with the app and are served from the CDN.

Files in this folder:

| File | Asset |
|---|---|
| `VFA_logo.webp` | Official VFA logo |
| `VFA_banner.webp` | VFA banner (wide hero/header lockup) |
| `VFA_Premier_League_logo.webp` | VPL — Premier League |
| `VFA_Champions_League_logo.webp` | VCL — Champions League |
| `VFA_Crown_Cup_logo.webp` | VCC — Crown Cup |
| `VFA_Super_Shield_logo.webp` | VSS — Super Shield |

Encoded as **WebP at display size** (288–320px square for logos, 1600px for the
banner). The originals were 1.3–2.1 MB PNGs — ~11 MB total, now ~289 KB. Competition
logos are padded to a transparent square so they render undistorted in the square
boxes the UI uses.

See `docs/08-design-system.md` §8 (Asset storage rule) for the full policy.
