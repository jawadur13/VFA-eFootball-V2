import { readFile } from "node:fs/promises";
import { cacheLife } from "next/cache";
import { join } from "node:path";
import { OG_COLOUR, OG_PARTNER, OG_SIZE } from "@/lib/og";

/**
 * The frame every generated share card is drawn in.
 *
 * One shape for all of them so a match, a club and a season read as the same
 * site in a Discord feed: the crest top left, what kind of thing this is top
 * right, the subject in the middle, and a line of detail at the bottom. The
 * competition's colour is the only thing that changes between them, which is
 * how the four competitions are told apart everywhere else on the site.
 *
 * These render through Satori, which is not a browser: every element holding
 * more than one child needs an explicit `display: flex`, there are no CSS
 * custom properties, and no stylesheet — hence the literal colours from
 * `og.ts` and the inline styles.
 */

/**
 * The crest, inlined.
 *
 * Its own file in /public/logos, not the app icon: the share cards read
 * `public/icon.png` until the app-icon themes (773c8ec, 16 Nov 2026) moved it,
 * and every card failed from then on.
 *
 * A cached function, so a prerender sees the same value in its cache-warming
 * pass as in the final one. An uncached file read there made the build miss
 * the cache on the next read and leave the competition cards per-request.
 */
export async function vfaCrest(): Promise<string> {
  "use cache";
  cacheLife("max");
  const file = await readFile(join(process.cwd(), "public", "logos", "vfa-crest.png"));
  return `data:image/png;base64,${file.toString("base64")}`;
}

export function Frame({
  accent,
  crestSrc,
  eyebrow,
  footer,
  children,
}: {
  /** The competition's colour, or the brand blue where there is no competition. */
  accent: string;
  crestSrc: string;
  /** What kind of page this is — "Champions League", "Club", "Season". */
  eyebrow: string;
  /** The quiet line along the bottom. */
  footer?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: OG_SIZE.width,
        height: OG_SIZE.height,
        backgroundColor: OG_COLOUR.bg,
        color: OG_COLOUR.fg,
        fontFamily: "sans-serif",
        position: "relative",
      }}
    >
      {/* The accent runs the full width, so it is visible at thumbnail size. */}
      <div
        style={{
          display: "flex",
          height: 12,
          width: "100%",
          backgroundColor: accent,
        }}
      />

      {/* A wash of the accent behind the top half, which keeps the card from
          reading as a black rectangle in a dark chat window. */}
      <div
        style={{
          display: "flex",
          position: "absolute",
          top: 12,
          left: 0,
          width: OG_SIZE.width,
          height: 300,
          background: `linear-gradient(180deg, ${accent}22 0%, ${OG_COLOUR.bg}00 100%)`,
        }}
      />

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          flex: 1,
          padding: "44px 64px 40px 64px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={crestSrc}
              width={64}
              height={64}
              alt=""
              style={{ borderRadius: 14 }}
            />
            <span
              style={{
                marginLeft: 18,
                fontSize: 30,
                fontWeight: 700,
                letterSpacing: 2,
                color: OG_COLOUR.fg,
              }}
            >
              VFA
            </span>
          </div>
          <span
            style={{
              fontSize: 26,
              fontWeight: 600,
              letterSpacing: 1,
              textTransform: "uppercase",
              color: accent,
            }}
          >
            {eyebrow}
          </span>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            justifyContent: "center",
          }}
        >
          {children}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 22,
            color: OG_COLOUR.subtle,
          }}
        >
          <span>{footer ?? ""}</span>
          {/* The partner's corner line sits over the site name (src/lib/sponsor.ts). */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            {OG_PARTNER ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  marginBottom: 8,
                  fontSize: 18,
                  color: OG_COLOUR.muted,
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={OG_PARTNER.markSrc} width={26} height={26} alt="" />
                <span style={{ marginLeft: 8 }}>{OG_PARTNER.text}</span>
              </div>
            ) : null}
            <span>Virtual Football Alliance</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * A club, as a circle of its short name and its full name.
 *
 * The circle carries the club's own abbreviation rather than initials worked
 * out from the name, so the card agrees with the rest of the site: Astral
 * Warriors is ASW everywhere, not AW here and ASW there.
 */
export function OgClub({
  name,
  initials,
  accent,
  align = "left",
}: {
  name: string;
  initials: string;
  accent: string;
  align?: "left" | "right";
}) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: align === "left" ? "flex-start" : "flex-end",
        width: 380,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: 104,
          height: 104,
          borderRadius: 52,
          backgroundColor: OG_COLOUR.raised,
          border: `3px solid ${accent}`,
          // A four-character short name needs the smaller size to fit.
          fontSize: initials.length > 3 ? 32 : 40,
          fontWeight: 700,
          color: OG_COLOUR.fg,
        }}
      >
        {initials}
      </div>
      <span
        style={{
          marginTop: 20,
          fontSize: 40,
          fontWeight: 700,
          lineHeight: 1.15,
          color: OG_COLOUR.fg,
          textAlign: align,
        }}
      >
        {name}
      </span>
    </div>
  );
}
